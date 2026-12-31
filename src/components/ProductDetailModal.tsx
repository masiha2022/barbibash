import { useEffect, useState } from 'react';
import { ArrowRight, Bell, Check, ChevronDown, Minus, Plus, ShieldCheck, Star, X } from 'lucide-react';
import { api } from '../api';
import type { CategoryInfo, Product, Review, StoreSettings } from '../types';
import {
  calcDiscountPercent,
  formatDateFa,
  formatToman,
  getProductTags,
  getTagBadgeClasses,
  toPersianDigits,
} from '../utils/format';
import {
  extractPreservedClaims,
  extractWeightClaims,
  fullProductCopy,
} from '../utils/productClaims';
import { StudioVessel } from './StudioVessel';
import { Breadcrumb } from './Breadcrumb';

interface ProductDetailModalProps {
  product: Product | null;
  allProducts: Product[];
  categories: CategoryInfo[];
  reviews: Review[];
  settings: StoreSettings;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (productId: string, variantId: string | undefined, quantity: number) => void;
  onNotify: (msg: string) => void;
  /** modal = لایه روی صفحه | page = صفحه مستقل کامل */
  presentation?: 'modal' | 'page';
}

export function ProductDetailModal({
  product,
  allProducts,
  categories,
  reviews,
  settings,
  onClose,
  onSelectProduct,
  onAddToCart,
  onNotify,
  presentation = 'modal',
}: ProductDetailModalProps) {
  const isPage = presentation === 'page';

  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'benefits' | 'ingredients' | 'usage' | 'reviews' | 'faq'>('benefits');
  const [activeImage, setActiveImage] = useState<string | undefined>(undefined);
  const [openFaq, setOpenFaq] = useState(0);

  // Restock alert state
  const [alertPhone, setAlertPhone] = useState('');
  const [alertSent, setAlertSent] = useState(false);

  // Review form state
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedVariantId(product.variants?.[0]?.id);
      setQuantity(1);
      setActiveTab('benefits');
      setActiveImage(product.gallery?.[0] || product.imageUrl);
      setAlertPhone('');
      setAlertSent(false);
      setOpenFaq(0);
      api.trackEvent('view', product.id);
    }
  }, [product]);

  if (!product) return null;

  const categoryLabel =
    categories.find((c) => c.id === product.category)?.label || product.category;
  const selectedVariant = product.variants?.find((v) => v.id === selectedVariantId);
  const activePrice = selectedVariant ? selectedVariant.price : product.price;
  const activeCompare = selectedVariant ? selectedVariant.compareAtPrice : product.compareAtPrice;
  const discount = calcDiscountPercent(activePrice, activeCompare);
  const available = product.inStock && product.stock > 0;
  const maxQty = Math.max(1, product.stock);
  const gallery =
    product.gallery && product.gallery.length > 0
      ? product.gallery
      : product.imageUrl
        ? [product.imageUrl]
        : [];
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const avgRating =
    productReviews.length > 0
      ? productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length
      : null;
  const productTags = getProductTags(product);

  const alternatives = allProducts
    .filter((p) => p.id !== product.id && p.inStock && p.stock > 0)
    .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
    .slice(0, 3);

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.submitRestockAlert(product.id, alertPhone);
      setAlertSent(true);
      onNotify('شماره شما برای اطلاع‌رسانی موجود شدن ثبت شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ثبت درخواست ناموفق بود.');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevSubmitting(true);
    try {
      const res = await api.submitReview({
        productId: product.id,
        authorName: revName,
        rating: revRating,
        comment: revComment,
      });
      setRevName('');
      setRevComment('');
      setRevRating(5);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ثبت نظر ناموفق بود.');
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div
      className={
        isPage
          ? 'min-h-screen bg-[#FFF7FA] dark:bg-[#150B13] animate-fade-in'
          : 'fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-2 sm:p-6 animate-fade-in'
      }
      onClick={isPage ? undefined : onClose}
      role={isPage ? undefined : 'dialog'}
      aria-modal={isPage ? undefined : true}
      aria-labelledby="pdp-title"
    >
      <div
        className={
          isPage
            ? 'relative w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-10 lg:py-12 space-y-6 sm:space-y-8 pb-28 sm:pb-12'
            : 'relative w-full max-w-5xl max-h-[94vh] overflow-y-auto bg-white dark:bg-[#1E111A] rounded-xl shadow-2xl border border-[#F1DBE4] dark:border-[#3A2233] animate-panel-rise'
        }
        onClick={isPage ? undefined : (e) => e.stopPropagation()}
      >
        {isPage ? (
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-berry)] transition-colors cursor-pointer order-2 sm:order-1"
            >
              <ArrowRight className="w-4 h-4" aria-hidden />
              بازگشت به فروشگاه
            </button>
            <Breadcrumb
              className="order-1 sm:order-2"
              items={[
                { label: 'فروشگاه', onClick: onClose },
                { label: categoryLabel, onClick: onClose },
                { label: product.name, current: true },
              ]}
            />
          </div>
        ) : null}
        <div className={isPage ? 'relative bg-white dark:bg-[#1E111A] rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] overflow-hidden' : undefined}>
        {!isPage ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جزئیات محصول"
            className="absolute top-3 left-3 z-20 flex items-center justify-center w-10 h-10 rounded-lg bg-white/95 dark:bg-[#241B21] border border-[#F1DBE4] dark:border-[#3B2C36] text-[#2A1320] dark:text-white hover:bg-[#FBEBF2] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-2 items-start gap-0 lg:gap-0">
          {/* Multi-angle studio gallery column */}
          <div className="bg-[#FFF7FA] dark:bg-[#190E16] p-4 sm:p-6 flex flex-col gap-3 border-b lg:border-b-0 lg:border-l border-[#F1DBE4] dark:border-[#3A2233]">
            <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[#F1DBE4] dark:border-[#3A2233] group bg-white">
              <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-105">
                <StudioVessel
                  theme={product.vesselTheme}
                  imageUrl={activeImage}
                  alt={product.name}
                  sku={product.sku}
                />
              </div>
              {productTags.length > 0 && (
                <div className="pointer-events-none absolute top-3 right-3 z-10 flex flex-wrap items-start gap-1.5 max-w-[82%]">
                  {productTags.map((tag) => (
                    <span
                      key={tag}
                      className={`${getTagBadgeClasses(tag)}`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {gallery.map((src, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImage(src)}
                    className={`aspect-square rounded-lg overflow-hidden border-2 p-1 transition-colors cursor-pointer bg-white ${
                      activeImage === src ? 'border-[#C62872]' : 'border-[#F1DBE4] hover:border-[#E6A8BD]'
                    }`}
                  >
                    <img
                      src={src}
                      alt={`${product.name} نمای ${toPersianDigits(i + 1)}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Direct WhatsApp / Telegram consult buttons */}
            <div className="grid grid-cols-2 gap-2.5 mt-auto pt-2">
              <a
                href={`https://wa.me/${settings.whatsappNumber || '989307167748'}?text=${encodeURIComponent(
                  `سلام، درباره محصول «${product.name}» سوال دارم.`
                )}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => api.trackEvent('whatsapp', product.id)}
                className="py-2.5 text-center rounded-lg border border-[#D6C6C2] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] text-xs font-semibold text-[#2A1320] dark:text-[#FDF2F6] hover:border-[#C62872] transition-colors"
              >
                مشاوره در واتساپ
              </a>
              <a
                href={`https://t.me/${(settings.telegramHandle || 'barbibash2427').replace(/^@/, '')}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => api.trackEvent('telegram', product.id)}
                className="py-2.5 text-center rounded-lg border border-[#D6C6C2] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] text-xs font-semibold text-[#2A1320] dark:text-[#FDF2F6] hover:border-[#C62872] transition-colors"
              >
                مشاوره در تلگرام
              </a>
            </div>
          </div>

          {/* Purchase module column */}
          <div className="p-5 sm:p-8 flex flex-col gap-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6C4F5E] dark:text-[#C0B1B8]">
                <span>{categoryLabel}</span>
                {product.origin && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.origin}</span>
                  </>
                )}
                {product.packCount && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.packCount}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
                <span aria-hidden="true">·</span>
                <span className={available ? 'text-[#C62872] dark:text-[#F48FB1] font-medium' : 'text-[#9E2A4F] font-medium'}>
                  {available ? `موجود (${toPersianDigits(product.stock)} عدد)` : 'ناموجود'}
                </span>
              </div>

              <h1 id="pdp-title" className="text-2xl sm:text-3xl lg:text-[2rem] font-bold text-[#2A1320] dark:text-white leading-snug text-balance tracking-tight">
                {product.name}
              </h1>

              {avgRating !== null && (
                <div className="flex items-center gap-1.5 text-xs text-[#6C4F5E] dark:text-[#C0B1B8]">
                  <Star className="w-3.5 h-3.5 fill-[#B88428] text-[#B88428]" />
                  <span className="font-semibold text-[#2A1320] dark:text-white tabular-nums">
                    {toPersianDigits(avgRating.toFixed(1))}
                  </span>
                  <span>({toPersianDigits(productReviews.length)} نظر تاییدشده)</span>
                </div>
              )}

              <p className="text-sm sm:text-[15px] leading-7 text-[#6C4F5E] dark:text-[#CFC2C8] whitespace-pre-line">
                {product.shortDescription || product.description}
              </p>

                {/* ادعاهای فروش استخراج‌شده از متن — حذف نمی‌شوند */}
                {(() => {
                  const copy = fullProductCopy(product);
                  const claims = extractPreservedClaims(copy);
                  const weights = extractWeightClaims(copy);
                  if (!claims.length && !weights.length) return null;
                  return (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {claims.map((c) => (
                        <span
                          key={c}
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#C62872]/10 text-[#C62872] border border-[#C62872]/25"
                        >
                          {c}
                        </span>
                      ))}
                      {weights.map((w, i) => (
                        <span
                          key={`w-${i}`}
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  );
                })()}

            </div>

            {/* Variant selector (e.g. 30-count / 60-count) */}
            {product.variants && product.variants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#2A1320] dark:text-[#FDF2F6]">
                  انتخاب بسته‌بندی / تعداد:
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const active = variant.id === selectedVariantId;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`px-3.5 py-2 rounded-xl border text-right transition-all duration-150 cursor-pointer ${
                          active
                            ? 'border-[#C62872] bg-gradient-to-l from-[#FCEEF4] to-[#FFF7FA] dark:from-[#3B182E] dark:to-[#281322] text-[#C62872] dark:text-[#FF85A8] shadow-xs'
                            : 'border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] text-[#2A1320] dark:text-[#FDF2F6] hover:border-[#EC4899]/60'
                        }`}
                      >
                        <span className="block text-xs font-bold">{variant.label}</span>
                        <span className="block text-[11px] opacity-85 tabular-nums mt-0.5">
                          {formatToman(variant.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price block */}
            <div className="py-3.5 border-y border-[#F1DBE4] dark:border-[#3A2233] flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-bold text-[#2A1320] dark:text-white tabular-nums">
                {formatToman(activePrice)}
              </span>
              {activeCompare && activeCompare > activePrice && (
                <>
                  <span className="text-sm text-[#8E6E7F] line-through tabular-nums">
                    {formatToman(activeCompare)}
                  </span>
                  {discount !== null && (
                    <span className="text-xs font-medium text-[#9E2A4F]">
                      {toPersianDigits(discount)}٪ تخفیف
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Quantity & Add button OR Restock alert */}
            {available ? (
              <div className="space-y-2.5">
                <div className="flex items-stretch gap-3">
                  <div className="flex items-center border border-[#F1DBE4] dark:border-[#3B2C36] rounded-lg bg-[#FFF7FA] dark:bg-[#241B21]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="کاهش تعداد"
                      className="w-10 h-11 flex items-center justify-center hover:bg-[#FFFFFF] dark:hover:bg-[#3A2233] rounded-r-lg cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-semibold tabular-nums">
                      {toPersianDigits(quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                      aria-label="افزایش تعداد"
                      className="w-10 h-11 flex items-center justify-center hover:bg-[#FFFFFF] dark:hover:bg-[#3A2233] rounded-l-lg cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product.id, selectedVariantId, quantity);
                      onClose();
                    }}
                    className="flex-1 h-11 px-6 rounded-lg bg-[#C62872] hover:bg-[#A31D5C] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    افزودن به سبد خرید
                  </button>
                </div>
                <a
                  href={`https://wa.me/${(settings.whatsappNumber || '989307167748').replace(/\D/g, '')}?text=${encodeURIComponent(
                    `سلام، قصد ثبت سفارش مستقیم از باربی باش را دارم:\n${product.name}${selectedVariant ? ` (${selectedVariant.label})` : ''} × ${toPersianDigits(quantity)} — ${formatToman(activePrice * quantity)}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => api.trackEvent('whatsapp', product.id)}
                  className="w-full h-10 rounded-lg border border-[#F1DBE4] dark:border-[#3A2233] hover:border-[#C62872] text-xs font-semibold text-[#2A1320] dark:text-[#FDF2F6] inline-flex items-center justify-center transition-colors"
                >
                  ثبت سریع این محصول در واتساپ
                </a>
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-[#FFF7FA] dark:bg-[#241B21] border border-[#F1DBE4] dark:border-[#3B2C36] space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2A1320] dark:text-white">
                  <Bell className="w-4 h-4 text-[#C62872]" />
                  <span>اطلاع‌رسانی به محض موجود شدن این محصول</span>
                </div>
                {alertSent ? (
                  <p className="text-xs text-[#C62872]">درخواست شما ثبت شد. به محض شارژ انبار با شما تماس می‌گیریم.</p>
                ) : (
                  <form onSubmit={handleRestockSubmit} className="flex gap-2">
                    <input
                      required
                      dir="ltr"
                      value={alertPhone}
                      onChange={(e) => setAlertPhone(e.target.value)}
                      placeholder="09123456789"
                      className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-[#F1DBE4] dark:border-[#3B2C36] bg-white dark:bg-[#1E111A] text-left"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#C62872] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      خبرم کن
                    </button>
              <button
                type="button"
                onClick={async () => {
                  const url = `${window.location.origin}/?product=${encodeURIComponent(product.id)}`;
                  try {
                    if (navigator.share) {
                      await navigator.share({ title: product.name, text: product.shortDescription, url });
                    } else {
                      await navigator.clipboard.writeText(url);
                      alert('لینک محصول کپی شد.');
                    }
                  } catch {
                    try {
                      await navigator.clipboard.writeText(url);
                    } catch { /* ignore */ }
                  }
                }}
                className="w-full mt-2 py-2.5 rounded-lg border border-[#F1DBE4] text-xs font-semibold text-[#2A1320] hover:bg-[#FFF7FA] cursor-pointer"
              >
                اشتراک‌گذاری لینک محصول
              </button>

                  </form>
                )}
              </div>
            )}

            {/* Tabs */}
            <div className="space-y-4">
              <div className="flex items-center gap-1 p-1 bg-[#FBEBF2] dark:bg-[#241B21] rounded-lg overflow-x-auto">
                {[
                  { id: 'benefits', label: 'مزایا' },
                  { id: 'ingredients', label: 'ترکیبات' },
                  { id: 'usage', label: 'مصرف' },
                  { id: 'reviews', label: `نظرات (${toPersianDigits(productReviews.length)})` },
                  { id: 'faq', label: 'سوالات' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as typeof activeTab)}
                    className={`flex-1 px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === t.id
                        ? 'bg-white dark:bg-[#150B13] text-[#2A1320] dark:text-white shadow-xs'
                        : 'text-[#6C4F5E] dark:text-[#C0B1B8]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="text-xs sm:text-sm text-[#473B41] dark:text-[#E0D5DA] leading-relaxed min-h-[110px]">
                {activeTab === 'benefits' && (
                  <ul className="space-y-2">
                    {product.benefits.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#C62872] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {activeTab === 'ingredients' && (
                  <p className="text-[#6C4F5E] dark:text-[#CFC2C8]">
                    {product.ingredients.join(' · ') || 'ترکیبات استاندارد گیاهی'}
                  </p>
                )}

                {activeTab === 'usage' && <p>{product.usage}</p>}

                {activeTab === 'reviews' && (
                  <div className="space-y-4">
                    {productReviews.length === 0 ? (
                      <p className="text-xs text-[#8E6E7F]">هنوز نظری برای این محصول تایید نشده است.</p>
                    ) : (
                      <div className="space-y-2.5 max-h-40 overflow-y-auto">
                        {productReviews.map((rev) => (
                          <div key={rev.id} className="p-3 rounded-lg bg-[#FFF7FA] dark:bg-[#241B21] border border-[#F1DBE4] dark:border-[#3A2233] space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-[#2A1320] dark:text-white">{rev.authorName}</span>
                              <span className="text-[#8E6E7F]">{formatDateFa(rev.createdAt)}</span>
                            </div>
                            <div className="flex items-center gap-0.5">
                              {Array.from({ length: rev.rating }).map((_, i) => (
                                <Star key={i} className="w-3 h-3 fill-[#B88428] text-[#B88428]" />
                              ))}
                            </div>
                            <p className="text-xs text-[#473B41] dark:text-[#E0D5DA]">{rev.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <form onSubmit={handleReviewSubmit} className="space-y-2 pt-3 border-t border-[#F1DBE4] dark:border-[#3A2233]">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          value={revName}
                          onChange={(e) => setRevName(e.target.value)}
                          placeholder="نام شما"
                          className="px-3 py-1.5 text-xs rounded-md border border-[#F1DBE4] dark:border-[#3B2C36] bg-[#FFF7FA] dark:bg-[#241B21]"
                        />
                        <select
                          value={revRating}
                          onChange={(e) => setRevRating(Number(e.target.value))}
                          className="px-3 py-1.5 text-xs rounded-md border border-[#F1DBE4] dark:border-[#3B2C36] bg-[#FFF7FA] dark:bg-[#241B21]"
                        >
                          <option value={5}>امتیاز ۵ از ۵</option>
                          <option value={4}>امتیاز ۴ از ۵</option>
                          <option value={3}>امتیاز ۳ از ۵</option>
                        </select>
                      </div>
                      <textarea
                        required
                        rows={2}
                        value={revComment}
                        onChange={(e) => setRevComment(e.target.value)}
                        placeholder="تجربه مصرف یا سوال شما..."
                        className="w-full px-3 py-1.5 text-xs rounded-md border border-[#F1DBE4] dark:border-[#3B2C36] bg-[#FFF7FA] dark:bg-[#241B21]"
                      />
                      <button
                        type="submit"
                        disabled={revSubmitting}
                        className="px-4 py-1.5 rounded-md bg-[#C62872] text-white text-xs font-semibold cursor-pointer"
                      >
                        {revSubmitting ? 'در حال ثبت...' : 'ثبت نظر'}
                      </button>
                    </form>
                  </div>
                )}

                {activeTab === 'faq' && (
                  <div className="divide-y divide-[#F1DBE4] dark:divide-[#3A2233]">
                    {(product.faqs || []).map((f, idx) => (
                      <div key={idx} className="py-2.5">
                        <button
                          type="button"
                          onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                          className="w-full flex items-center justify-between gap-2 text-right text-xs font-semibold text-[#2A1320] dark:text-white cursor-pointer"
                        >
                          <span>{f.question}</span>
                          <ChevronDown className={`w-3.5 h-3.5 ${openFaq === idx ? 'rotate-180' : ''}`} />
                        </button>
                        {openFaq === idx && <p className="text-xs text-[#6C4F5E] dark:text-[#C0B1B8] mt-1.5">{f.answer}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2 pt-3 border-t border-[#F1DBE4] dark:border-[#3A2233] text-xs text-[#6C4F5E] dark:text-[#C0B1B8]">
              <ShieldCheck className="w-4 h-4 text-[#C62872] shrink-0 mt-0.5" />
              <p>{product.safetyNote}</p>
              <p className="mt-3 text-[11px] leading-6 text-[#8E6E7F] border-t border-[#F1DBE4] pt-3">
                توجه: مکمل‌های غذایی جایگزین تشخیص، درمان یا توصیه پزشک نیستند. در صورت بارداری، شیردهی، مصرف دارو یا بیماری زمینه‌ای، پیش از استفاده با پزشک مشورت کنید.
              </p>
            </div>
            {Array.isArray(product.keywords) && product.keywords.length > 0 && (
              <p className="text-[11px] text-[#8E6E7F] dark:text-[#9D8D95] leading-relaxed">
                کلیدواژه‌های مرتبط: {product.keywords.join('، ')}
              </p>
            )}
          </div>
        </div>

        {/* Related / Alternative Products Strip */}
        {alternatives.length > 0 && (
          <div className="p-5 sm:p-6 border-t border-[#F1DBE4] dark:border-[#3A2233] bg-[#FFF7FA] dark:bg-[#140F13] space-y-3">
            <p className="text-xs font-bold text-[#6C4F5E] dark:text-[#C0B1B8]">
              {available ? 'محصولات مشابه پیشنهادی' : 'جایگزین‌های موجود پیشنهادی'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {alternatives.map((alt) => (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => onSelectProduct(alt)}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-white dark:bg-[#1E111A] border border-[#F1DBE4] dark:border-[#3A2233] hover:border-[#C62872] text-right cursor-pointer"
                >
                  <div className="w-14 h-12 rounded-md overflow-hidden shrink-0 border border-[#F1DBE4] dark:border-[#3A2233]">
                    <StudioVessel
                      theme={alt.vesselTheme}
                      imageUrl={alt.imageUrl}
                      alt={alt.name}
                      sku={alt.sku}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#2A1320] dark:text-white truncate">{alt.name}</p>
                    <p className="text-[11px] font-bold text-[#C62872] dark:text-[#F48FB1] tabular-nums mt-0.5">
                      {formatToman(alt.price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}



        {isPage && (
          <section className="mt-2 space-y-4 border-t border-[#F1DBE4] dark:border-[#3A2233] pt-6 sm:pt-8">
            <h2 className="text-base sm:text-lg font-bold text-[#2A1320] dark:text-white">مشخصات فنی</h2>
            <div className="overflow-x-auto rounded-xl border border-[#F1DBE4] dark:border-[#3A2233]">
              <table className="w-full text-sm text-right min-w-[280px]">
                <tbody className="divide-y divide-[#F1DBE4] dark:divide-[#3A2233]">
                  <tr className="bg-white dark:bg-[#1E111A]">
                    <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8] w-[40%]">نام محصول</th>
                    <td className="px-3 sm:px-4 py-2.5 text-[#2A1320] dark:text-white font-medium">{product.name}</td>
                  </tr>
                  <tr className="bg-[#FFF7FA]/70 dark:bg-[#190E16]/50">
                    <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8]">کد / SKU</th>
                    <td className="px-3 sm:px-4 py-2.5 text-[#2A1320] dark:text-white font-mono text-xs sm:text-sm" dir="ltr">{product.sku}</td>
                  </tr>
                  {product.origin ? (
                    <tr className="bg-white dark:bg-[#1E111A]">
                      <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8]">کشور / مبدأ ساخت</th>
                      <td className="px-3 sm:px-4 py-2.5 text-[#2A1320] dark:text-white">{product.origin}</td>
                    </tr>
                  ) : null}
                  {product.packCount ? (
                    <tr className="bg-[#FFF7FA]/70 dark:bg-[#190E16]/50">
                      <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8]">تعداد در بسته</th>
                      <td className="px-3 sm:px-4 py-2.5 text-[#2A1320] dark:text-white">{product.packCount}</td>
                    </tr>
                  ) : null}
                  <tr className="bg-white dark:bg-[#1E111A]">
                    <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8]">دسته‌بندی</th>
                    <td className="px-3 sm:px-4 py-2.5 text-[#2A1320] dark:text-white">{categoryLabel}</td>
                  </tr>
                  <tr className="bg-[#FFF7FA]/70 dark:bg-[#190E16]/50">
                    <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8]">قیمت واحد</th>
                    <td className="px-3 sm:px-4 py-2.5 text-[#2A1320] dark:text-white font-bold tabular-nums">{formatToman(activePrice)}</td>
                  </tr>
                  {activeCompare && activeCompare > activePrice ? (
                    <tr className="bg-white dark:bg-[#1E111A]">
                      <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8]">قیمت قبل از تخفیف</th>
                      <td className="px-3 sm:px-4 py-2.5 text-[#8E6E7F] line-through tabular-nums">{formatToman(activeCompare)}</td>
                    </tr>
                  ) : null}
                  <tr className="bg-[#FFF7FA]/70 dark:bg-[#190E16]/50">
                    <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8]">موجودی انبار</th>
                    <td className="px-3 sm:px-4 py-2.5 text-[#2A1320] dark:text-white tabular-nums">
                      {available ? `${toPersianDigits(product.stock)} عدد` : 'ناموجود'}
                    </td>
                  </tr>
                  {product.ingredients?.length ? (
                    <tr className="bg-white dark:bg-[#1E111A]">
                      <th className="px-3 sm:px-4 py-2.5 font-semibold text-[#6C4F5E] dark:text-[#C0B1B8] align-top">ترکیبات فعال / مواد</th>
                      <td className="px-3 sm:px-4 py-2.5 text-[#2A1320] dark:text-white leading-7">
                        {product.ingredients.join('، ')}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* صفحه مستقل: بلوک محتوای کامل برای مطالب بیشتر */}
        {isPage && (
          <section className="mt-2 space-y-6 border-t border-[#F1DBE4] dark:border-[#3A2233] pt-8">
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#2A1320] dark:text-white">معرفی کامل محصول</h2>
              <p className="text-sm sm:text-[15px] leading-8 text-[#473B41] dark:text-[#C0B1B8] whitespace-pre-line">
                {product.description}
              </p>
            </div>
            {product.benefits?.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-[#2A1320] dark:text-white">مزایای کلیدی</h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {product.benefits.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex gap-2.5 text-sm text-[#473B41] dark:text-[#C0B1B8] leading-relaxed rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-[#FFF7FA]/80 dark:bg-[#190E16]/60 px-3.5 py-3"
                    >
                      <Check className="w-4 h-4 text-[#C62872] shrink-0 mt-0.5" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {product.ingredients?.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-[#2A1320] dark:text-white">ترکیبات</h2>
                <div className="flex flex-wrap gap-2">
                  {product.ingredients.map((ing, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F8E9F0] dark:bg-[#2A1824] text-[#6C4F5E] dark:text-[#E0D5DA] border border-[#F1DBE4] dark:border-[#3A2233]"
                    >
                      {ing}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {product.usage && (
              <div className="space-y-2 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] p-4 sm:p-5 bg-white dark:bg-[#1E111A]">
                <h2 className="text-lg font-bold text-[#2A1320] dark:text-white">نحوه مصرف</h2>
                <p className="text-sm leading-7 text-[#473B41] dark:text-[#C0B1B8] whitespace-pre-line">{product.usage}</p>
              </div>
            )}
            {product.safetyNote && (
              <div className="space-y-2 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] p-4 sm:p-5">
                <h2 className="text-lg font-bold text-[#2A1320] dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#C62872]" aria-hidden />
                  شرایط مصرف و تداخل‌ها
                </h2>
                <p className="text-sm leading-7 text-[#473B41] dark:text-[#C0B1B8] whitespace-pre-line">{product.safetyNote}</p>
              </div>
            )}
            {product.faqs && product.faqs.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-[#2A1320] dark:text-white">سوالات متداول</h2>
                <div className="space-y-2">
                  {product.faqs.map((f, idx) => (
                    <details
                      key={idx}
                      className="group rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] open:shadow-sm"
                    >
                      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-[#2A1320] dark:text-white flex justify-between gap-3">
                        <span>{f.question}</span>
                        <ChevronDown className="w-4 h-4 shrink-0 text-[#8E6E7F] group-open:rotate-180 transition-transform" />
                      </summary>
                      <p className="px-4 pb-4 text-sm leading-7 text-[#6C4F5E] dark:text-[#C0B1B8]">{f.answer}</p>
                    </details>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Mobile sticky bottom buy bar */}
        {available && (
          <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/95 dark:bg-[#1E111A]/95 backdrop-blur-md border-t border-[#F1DBE4] dark:border-[#3A2233] flex items-center justify-between gap-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
            <span className="text-sm font-bold text-[#2A1320] dark:text-white tabular-nums">
              {formatToman(activePrice)}
            </span>
            <button
              type="button"
              onClick={() => {
                onAddToCart(product.id, selectedVariantId, quantity);
                onClose();
              }}
              className="px-5 py-3 rounded-xl bg-[#C62872] text-white text-sm font-bold cursor-pointer min-h-[44px] flex-1 max-w-[55%]"
            >
              افزودن به سبد خرید
            </button>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

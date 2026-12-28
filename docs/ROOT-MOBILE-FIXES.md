# اصلاح ریشه‌ای موبایل — باربی باش

## مشکلات گزارش‌شده و گسترش بررسی

| گزارش | ریشه | موارد مشابه پیدا شده |
|--------|------|----------------------|
| پاپ‌آپ تخفیف دکمه ندارد | ناسازگاری props بین App و ExitIntentPopup | هر پاپ‌آپی که onClose اجباری دارد ولی از App پاس نمی‌شود |
| واتساپ مرورگر را می‌بندد | `target=_blank` / `window.open` روی موبایل | FloatingWhatsApp، CartDrawer، ProductDetailModal، WellnessAdvisor، فوتر App، ExitIntent |
| هیرو پایین می‌رود | object-position + کنتراست ضعیف موبایل | هر بنر full-bleed با object-cover |

## راه‌حل ریشه

فایل مرکزی:
```
src/utils/whatsapp.ts
```
توابع: `buildWhatsAppUrl`, `openWhatsApp`, `handleWhatsAppAnchorClick`, `digitsOnlyPhone`

**قانون:** از این به بعد هیچ `window.open(wa.me)` و هیچ `<a target=_blank>` واتساپ بدون `handleWhatsAppAnchorClick` نباشد.

## فایل‌های این بسته (جایگزین مستقیم)

```
src/utils/whatsapp.ts
src/components/ExitIntentPopup.tsx
src/components/FloatingWhatsApp.tsx
src/components/HeroComposition.tsx
```

## پچ‌های دستی باقی‌مانده در فایل‌های بزرگ

### 1) CartDrawer.tsx
روی هر `<a href={whatsappUrl} target="_blank" ...>`:

```tsx
import { handleWhatsAppAnchorClick, digitsOnlyPhone } from '../utils/whatsapp';

// onClick:
onClick={(e) => {
  api.trackEvent('whatsapp', 'checkout');
  handleWhatsAppAnchorClick(e, whatsappNumber, whatsappMessage);
  // gtag اختیاری...
}}
```

### 2) ProductDetailModal.tsx
هر لینک `wa.me`:

```tsx
import { buildWhatsAppUrl, handleWhatsAppAnchorClick, digitsOnlyPhone } from '../utils/whatsapp';

const phone = digitsOnlyPhone(settings.whatsappNumber);
const text = `سلام، ...`;
<a
  href={buildWhatsAppUrl(phone, text)}
  target="_blank"
  rel="noopener noreferrer"
  onClick={(e) => {
    api.trackEvent('whatsapp', product.id);
    handleWhatsAppAnchorClick(e, phone, text);
  }}
>
```

### 3) WellnessAdvisorSection.tsx — همان الگو

### 4) App.tsx فوتر لینک واتساپ — همان الگو

### 5) هیرو در App.tsx
```tsx
<section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-10 pt-3 pb-4 sm:pt-4 sm:pb-6 lg:pt-6 lg:pb-8">
  <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#1C0915] min-h-[min(72vw,340px)] sm:min-h-[320px] lg:min-h-[360px] flex items-end sm:items-center shadow-2xl shadow-[#C62872]/15">
    <HeroComposition />
    <div className="relative z-10 w-full max-w-2xl p-5 pt-14 sm:p-12 lg:p-16 flex flex-col items-start gap-3 sm:gap-6 animate-fade-up">
```

دکمه‌های CTA هیرو: `min-h-[44px] w-full sm:w-auto`

## تست موبایل (چک‌لیست)

- [ ] هیرو بالای صفحه، تیتر خوانا
- [ ] پاپ‌آپ تخفیف: بستن و «دریافت پیشنهاد» هر دو کار می‌کنند
- [ ] دکمه سبز واتساپ → اپ واتساپ باز می‌شود
- [ ] سبد → ثبت در واتساپ → اپ باز می‌شود
- [ ] صفحه محصول → ثبت سریع واتساپ
- [ ] safe-area پایین (آیفون با home indicator) دکمه زیر لبه نرود

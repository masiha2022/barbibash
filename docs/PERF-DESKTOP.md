# بهینه‌سازی عملکرد + ریسپانسیو دسکتاپ

## فایل‌ها
```
src/components/MobileStatsBar.tsx
src/components/ClaimTrustStrip.tsx
src/components/OptimizedImage.tsx
src/components/ProductCard.tsx
src/styles/perf-desktop.css
```

## ۱) CSS
محتوای `perf-desktop.css` را به انتهای `src/index.css` بچسبان  
یا در `main.tsx`:
```ts
import './styles/perf-desktop.css';
```

## ۲) گرید محصولات در App.tsx
```tsx
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 products-grid-responsive gap-4 sm:gap-6 lg:gap-7">
```
روی xl چهار ستون می‌شود.

برای ۲–۳ کارت اول:
```tsx
<ProductCard priority={index < 2} ... />
```

## ۳) هیرو دسکتاپ (کلاس پیشنهادی)
```tsx
<section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-10 pt-3 sm:pt-6 pb-4 sm:pb-8">
  <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden min-h-[220px] sm:min-h-[340px] lg:min-h-[400px] flex items-end sm:items-center">
```

## بهینه‌سازی‌های اعمال‌شده
| مورد | اثر |
|------|-----|
| `memo` روی Stats / Claims / Image / Card | کمتر re-render |
| تایمر فقط وقتی تب visible است | کمتر CPU پس‌زمینه |
| `content-visibility: auto` | رندر سبک‌تر لیست بلند |
| `will-change` فقط روی hover card | انیمیشن نرم بدون jank |
| `sizes` روی img | انتخاب بهتر رزولوشن |
| گرید xl ۴ ستونه | استفاده بهتر از عرض دسکتاپ |
| `prefers-reduced-motion` | دسترسی‌پذیری |

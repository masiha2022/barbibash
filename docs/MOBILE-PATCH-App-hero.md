# پچ هیرو در App.tsx (موبایل)

در بخش Section 1 (Cinematic Full-Bleed...) کلاس‌های `section` / `div` بیرونی را این‌طور تنظیم کن تا هیرو بالای صفحه بماند و متن دیده شود:

## قبل (نمونه)
```tsx
<section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pt-4 pb-6 lg:pt-6 lg:pb-8">
  <div className="relative rounded-3xl overflow-hidden bg-[#1C0915] min-h-[280px] sm:min-h-[320px] lg:min-h-[360px] flex items-center shadow-2xl shadow-[#C62872]/15">
    <HeroComposition />
    <div className="relative z-10 w-full max-w-2xl p-7 sm:p-12 lg:p-16 flex flex-col items-start gap-5 sm:gap-6 animate-fade-up">
```

## بعد (پیشنهادی)
```tsx
<section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-10 pt-3 pb-4 sm:pt-4 sm:pb-6 lg:pt-6 lg:pb-8">
  <div
    className="
      relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#1C0915]
      min-h-[min(72vw,340px)] sm:min-h-[320px] lg:min-h-[360px]
      flex items-end sm:items-center
      shadow-2xl shadow-[#C62872]/15
    "
  >
    <HeroComposition />
    <div
      className="
        relative z-10 w-full max-w-2xl
        p-5 pt-16 sm:p-12 lg:p-16
        flex flex-col items-start gap-3 sm:gap-6
        animate-fade-up
      "
    >
```

نکات:
- `items-end` روی موبایل متن را روی قسمت پایین‌تر تصویر با گرادیان تیره می‌گذارد (خوانا).
- `pt-16` روی موبایل فاصله از لبه بالا می‌دهد تا با هدر تداخل نکند.
- دکمه‌های CTA داخل هیرو `min-h-[44px]` و `w-full sm:w-auto` داشته باشند.

## دکمه واتساپ داخل هیرو (اگر هست)
به‌جای `window.open` از همان الگو استفاده کن:
```ts
window.location.href = `https://wa.me/${phone}?text=...`;
```
یا `<a href={waUrl}>`.

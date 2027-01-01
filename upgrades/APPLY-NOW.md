# اعمال فوری – نسخه 1.6

## واقعیت مهم درباره سایت فعلی
بعضی قابلیت‌ها **از قبل در مخزن هستند**:
- نوار چسبان افزودن به سبد در `ProductDetailModal` (از قبل وجود دارد)
- کامپوننت `FreeShippingProgress` (وجود داشت ولی در CartDrawer استفاده نمی‌شد)

## چیزی که در این بسته واقعاً جدید/مفید است

| فایل | وضعیت نسبت به مخزن | اثر |
|------|---------------------|-----|
| `CartDrawer.tsx` | **Patch واقعی** | نوار ارسال رایگان داخل سبد نمایش داده می‌شود |
| `OptimizedImage.tsx` | بهبود یافته | WebP/AVIF + picture |
| `public/sw.js` | بهبود یافته | کش بهتر |
| `analytics.ts` | جدید | eventهای استاندارد GA4 |
| `seo.enhanced.ts` | جدید/ادغام | Schema قوی‌تر |
| `a11y.ts` / `cartRecovery.ts` | جدید | فوکوس + ریکاوری سبد |
| `MobileFilterSheet.tsx` | جدید | UI فیلتر موبایل |

---

## دستور اعمال (حداقل برای دیدن یک تغییر در سبد)

```bash
git clone https://github.com/masiha2022/barbibash.git
cd barbibash
git checkout -b upgrade/cart-freeshipping

# از بسته:
cp path/to/BarbiBash-Fixes/src/components/CartDrawer.tsx src/components/
# FreeShippingProgress از قبل در مخزن هست؛ اگر نبود:
# cp path/to/BarbiBash-Fixes/src/components/FreeShippingProgress.tsx src/components/

npm run build
npm run cf:deploy
```

بعد از دیپلوی: سبد را باز کنید → باید نوار «تا ارسال رایگان» را ببینید.

---

## ترتیب پیشنهادی اعمال کامل

1. `CartDrawer.tsx` (تغییر قابل مشاهده در سبد)
2. `OptimizedImage.tsx` + `public/sw.js` (سرعت)
3. `src/utils/analytics.ts` + فراخوانی در PDP
4. بقیه utils و MobileFilterSheet
EOF

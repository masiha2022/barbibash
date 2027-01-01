# Step 1 — برچسب محصول + اشتراک روی کارت

## هدف
- برچسب‌های بزرگ‌تر، خوانا و جذاب‌تر (گرادیان + آیکون)
- دکمه اشتراک روی کارت محصول (Web Share API یا کپی لینک `/product/:id`)

## فایل‌ها (جایگزین روی ریپو)
```
src/components/Badge.tsx          ← جایگزین کامل
src/components/ProductCard.tsx    ← جایگزین کامل
src/utils/share.ts                ← جدید
```

## وابستگی
- `OptimizedImage` از قبل در پروژه هست
- `routes.productPath` در `src/utils/routes.ts` موجود است
- آیکون‌های lucide-react: Share2, Check, Flame, Sparkles, Tag, Star, AlertTriangle

## دیپلوی
```bash
npm run build
npx wrangler deploy
```
سپس کش SW مرورگر را پاک کنید.

## تست دستی
1. موبایل: برچسب ٪تخفیف و پرفروش خوانا باشد
2. دکمه اشتراک (آیکون) گوشه چپ بالای تصویر کارت
3. در موبایل شیت اشتراک سیستم؛ در دسکتاپ معمولاً کپی لینک + تیک سبز
4. لینک باید شبیه `https://…/product/slim-boost` باشد

## توقف و ادامه
پس از اتمام → `docs/PROGRESS.md` را به‌روز کنید → Step 2.

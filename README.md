# ارتقا: سئوی صفحه محصول + موبایل + مشخصات فنی

## سئوی صفحه محصول
- JSON-LD اختصاصی: Product + Offer + AggregateRating + Review + Breadcrumb + FAQPage
- Title غنی: نام | مبدأ | بسته‌بندی | برند
- Description از `seoMeta` یا ترکیب توضیح کوتاه + مبدأ + بسته + ترکیبات + SKU
- URL تمیز `/product/:id` در schema فروشگاه و sitemap

## موبایل
- پدینگ و فاصله مناسب صفحه محصول
- نوار خرید ثابت پایین با safe-area و دکمه لمسی بزرگ‌تر
- جدول مشخصات با اسکرول افقی در عرض کم

## مشخصات فنی در صفحه
جدول: نام، SKU، مبدأ، تعداد در بسته، دسته، قیمت، موجودی، ترکیبات کامل  
بخش‌های معرفی، مزایا، ترکیبات، مصرف، شرایط مصرف، FAQ — بدون کوتاه‌سازی محافظه‌کارانه در قالب UI

## فایل‌ها
```
src/App.tsx
src/utils/seo.ts
src/utils/routes.ts
src/utils/format.ts
src/components/ProductDetailModal.tsx
src/components/ArticleModal.tsx
src/components/JournalPage.tsx
src/components/AdvisorPage.tsx
src/tag-fancy.css  → به index.css اضافه شود
worker/index.ts
```

```bash
npm run build && npx wrangler deploy
```


## لینک داخلی + استخراج doctorsalamat
- گزارش: `docs/DOCTORSALAMAT-EXTRACT.md`
- راهنما: `docs/INTERNAL-LINKS.md`
- کد: `src/utils/internalLinks.ts` (در ArticleModal فعال است)

سایت doctorsalamat.top در زمان استخراج کاتالوگ فنی قابل‌خواندن نداد؛ ادعای تبلیغاتی کپی نشده است.


## ادعاهای بازاریابی (درخواست شما)
- `ClaimTrustStrip`: بدون عوارض، بدون بازگشت وزن، ضمانت اصالت، تضمین بهترین قیمت، ارسال سراسر کشور
- `SuccessStories`: نظرات نمونه با اعداد کاهش وزن (۳۰ / ۱۵ / ۱۲ کیلو)
- متن پیشنهادی پنل: `docs/MARKETING-CLAIMS.md`

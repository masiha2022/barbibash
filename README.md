# باربی باش — بسته ارتقای جامع

این بسته پیشنهادهای بررسی‌شده را تا حد ممکن در کد اعمال می‌کند.

## فایل‌های تغییر یافته

| مسیر | تغییر |
|------|--------|
| `src/components/AdminPanel.tsx` | آپلود تصویر مقاله، ویرایش مقاله، فیلدهای کامل (دسته/زمان/سئو)، پیش‌نمایش تصویر در لیست |
| `src/api.ts` | متد `updateArticle` |
| `src/utils/seo.ts` | og:image دینامیک، canonical، BreadcrumbList، SearchAction، GA helper، schema مقاله با url/author |
| `src/App.tsx` | همگام‌سازی URL با `?product=` / `?article=`، جستجوی `?q=`، رویداد GA view_item، دکمه شناور واتساپ، لینک حریم خصوصی |
| `src/components/AboutFaqModal.tsx` | تب حریم خصوصی |
| `src/components/ArticleModal.tsx` | دکمه اشتراک‌گذاری لینک |
| `src/components/ProductDetailModal.tsx` | دیسکلیمر پزشکی |
| `src/components/WellnessAdvisorSection.tsx` | دیسکلیمر مشاور |
| `index.html` | og:image پیش‌فرض، robots، canonical |
| `server.ts` | `PATCH /api/articles/:id` |
| `worker/index.ts` | `PATCH /api/articles/:id` |

## نحوه اعمال

1. فایل‌های این بسته را روی پروژه اصلی کپی/جایگزین کنید (ساختار مسیرها حفظ شده است).
2. `npm install` (در صورت نیاز) و بیلد:
   - فرانت: `npm run build`
   - دیپلوی Worker/Pages طبق روال فعلی پروژه
3. در پنل ادمین → تنظیمات، در صورت داشتن Measurement ID گوگل آنالیتیکس را وارد کنید تا GA4 فعال شود.

## مواردی که نیاز به اقدام خارج از کد دارند

- **دامنه اختصاصی** به‌جای `*.workers.dev`
- **درگاه پرداخت آنلاین** (زرین‌پال و …) — نیاز به حساب و کلید API
- **اینماد / مجوزهای قانونی**
- **SMS provider** برای اعلان وضعیت سفارش
- **نقش چندکاربره ادمین** (معماری auth گسترده‌تر)
- **مسیرهای path-based واقعی** مثل `/product/id` بدون `?` — نیاز به پیکربندی SPA fallback در Cloudflare و React Router کامل

## تست سریع پس از دیپلوی

1. پنل → مجله: آپلود تصویر + انتشار + ویرایش مقاله
2. باز کردن `/?article=...` و اشتراک‌گذاری
3. مشاهده `og:image` در debugger شبکه‌های اجتماعی
4. دکمه سبز واتساپ پایین-چپ صفحه
5. فوتر → حریم خصوصی
6. `sitemap.xml` شامل مقالات

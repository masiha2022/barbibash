# باربی باش (BarbiBash)

**فروشگاه تخصصی مکمل‌های لاغری و تناسب اندام**

فروشگاه آنلاین مدرن و سبک‌وزن برای فروش مکمل‌های لاغری، چربی‌سوز و محصولات سلامت. بدون درگاه پرداخت آنلاین — سفارش‌ها از طریق واتساپ ثبت می‌شوند. دیپلوی روی Cloudflare Workers + KV.

**دمو زنده:** [https://barbibash.bashbarbi10.workers.dev](https://barbibash.bashbarbi10.workers.dev)

---

## فهرست مطالب

- [ویژگی‌ها](#ویژگی‌ها)
- [تکنولوژی‌ها](#تکنولوژی‌ها)
- [ساختار پروژه](#ساختار-پروژه)
- [نصب و راه‌اندازی محلی](#نصب-و-راه‌اندازی-محلی)
- [متغیرهای محیطی](#متغیرهای-محیطی)
- [دیپلوی روی Cloudflare](#دیپلوی-روی-cloudflare)
- [پنل ادمین](#پنل-ادمین)
- [APIها](#apiها)
- [SEO و PWA](#seo-و-pwa)
- [پیشنهادهای محتوایی پس از دیپلوی](#پیشنهادهای-محتوایی-پس-از-دیپلوی)
- [لایسنس](#لایسنس)

---

## ویژگی‌ها

### تجربه کاربری و تبدیل
- کاتالوگ کامل محصولات با فیلتر دسته‌بندی، سقف قیمت، مرتب‌سازی (تخفیف، جدیدترین، پرفروش)
- سبد خرید با Drawer و پشتیبانی از واریانت
- مقایسه محصولات کنار هم
- نشان «فقط N عدد باقی‌مانده» برای موجودی کم
- بازدیدهای اخیر (localStorage) با نوار افقی
- اشتراک‌گذاری لینک محصول و مقاله
- دکمه شناور واتساپ + رویداد `generate_lead`
- پیگیری سفارش با کد رهگیری
- مشاور هوشمند تناسب اندام (بر اساس BMI، هدف و سطح فعالیت)
- محاسبه‌گر BMI، کالری، پروتئین و آب روزانه
- برنامه‌های پیشنهادی (Ritual Builder)
- دیسکلیمر پزشکی و حریم خصوصی

### فروشگاه و محتوا
- بیش از ۵۰ محصول با جزئیات کامل (ترکیبات، نحوه مصرف، نکات ایمنی، FAQ)
- مجله سلامت و سبک زندگی با مقالات قابل ویرایش
- محصولات مرتبط داخل مقالات (لینک داخلی سئو)
- تخفیف سراسری و آستانه ارسال رایگان قابل تنظیم از پنل

### پنل ادمین کامل
- مدیریت محصولات (ایجاد، ویرایش، موجودی، قیمت، تصویر، انتشار)
- مدیریت مقالات (متن کامل + تصویر شاخص)
- مدیریت سفارش‌ها و تغییر وضعیت
- مدیریت نظرات و تأیید آن‌ها
- کوپن تخفیف
- اعلان موجود شدن (Restock Alert)
- داشبورد شاخص‌های لحظه‌ای
- تنظیمات فروشگاه (شماره واتساپ، اینستاگرام، تخفیف سراسری، GA و ...)

### زیرساخت
- فرانت‌اند SPA با React + Vite + Tailwind
- بک‌اند روی Cloudflare Workers + Cloudflare KV
- پشتیبانی از حالت محلی (Express + فایل JSON) برای توسعه
- PWA با Service Worker قوی و کش استاتیک
- Schema.org کامل (Product, Article, Breadcrumb, SearchAction)
- Open Graph و Canonical دینامیک

---

## تکنولوژی‌ها

| لایه | تکنولوژی |
|------|----------|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| Icons | Lucide React |
| Backend (Production) | Cloudflare Workers + KV |
| Backend (Local) | Express + tsx |
| AI (اختیاری) | Google Gemini (`@google/genai`) |
| Deploy | Wrangler |

---

## ساختار پروژه

```
barbibash/
├── data/                    # داده‌های محلی (store.json, sessions.json)
├── public/                  # فایل‌های استاتیک
├── src/
│   ├── components/          # کامپوننت‌های UI
│   │   ├── AdminPanel.tsx
│   │   ├── CartDrawer.tsx
│   │   ├── CompareModal.tsx
│   │   ├── ProductDetailModal.tsx
│   │   ├── WellnessAdvisorSection.tsx
│   │   ├── RitualBuilderSection.tsx
│   │   └── ...
│   ├── data/                # داده‌های seed فرانت
│   ├── utils/               # توابع کمکی (فرمت تاریخ فارسی و ...)
│   ├── api.ts               # لایه ارتباط با API
│   ├── App.tsx
│   ├── types.ts             # تایپ‌های کامل TypeScript
│   └── main.tsx
├── worker/
│   ├── index.ts             # Worker اصلی Cloudflare
│   └── seed.json            # داده اولیه برای KV
├── server.ts                # سرور Express برای توسعه محلی
├── wrangler.jsonc           # کانفیگ Cloudflare
├── vite.config.ts
├── package.json
└── .env.example
```

---

## نصب و راه‌اندازی محلی

### پیش‌نیازها
- Node.js 18 یا بالاتر
- npm یا pnpm

### مراحل

```bash
# کلون کردن
git clone https://github.com/masiha2022/barbibash.git
cd barbibash

# نصب وابستگی‌ها
npm install

# کپی فایل محیط
cp .env.example .env

# اجرای حالت توسعه (فرانت + بک‌اند Express)
npm run dev
```

سایت روی `http://localhost:3000` (یا پورتی که در خروجی نشان داده می‌شود) در دسترس خواهد بود.

### اسکریپت‌های موجود

| دستور | توضیح |
|-------|-------|
| `npm run dev` | اجرای سرور توسعه با tsx |
| `npm run build` | بیلد production با Vite |
| `npm run preview` | پیش‌نمایش بیلد |
| `npm run lint` | بررسی TypeScript |
| `npm run cf:deploy` | بیلد + دیپلوی روی Cloudflare |
| `npm run clean` | پاک کردن `dist` و فایل‌های موقت |

---

## متغیرهای محیطی

فایل `.env` را بر اساس `.env.example` بسازید:

```env
# کلید Gemini برای قابلیت‌های هوش مصنوعی (مشاور، تولید متن)
GEMINI_API_KEY=your_gemini_api_key

# آدرس نهایی اپلیکیشن
APP_URL=https://your-domain.workers.dev

# رمز عبور اولیه پنل ادمین
ADMIN_PASSWORD=your-strong-password
```

> در محیط Cloudflare، متغیرها را از طریق Dashboard → Workers → Settings → Variables تنظیم کنید.

---

## دیپلوی روی Cloudflare

1. حساب Cloudflare و نصب Wrangler:
   ```bash
   npm install -g wrangler
   wrangler login
   ```

2. KV Namespace را در `wrangler.jsonc` تنظیم کنید (یا از دستور زیر بسازید):
   ```bash
   wrangler kv:namespace create BARBIBASH_KV
   ```

3. بیلد و دیپلوی:
   ```bash
   npm run cf:deploy
   ```

4. پس از دیپلوی، داده‌های اولیه (`worker/seed.json`) به‌صورت خودکار در صورت خالی بودن KV لود می‌شوند.

### نکات مهم دیپلوی
- Worker مسیرهای `/api/*` و `/uploads/*` را قبل از Assets اجرا می‌کند.
- حالت `single-page-application` برای روتینگ فرانت فعال است.
- Observability به صورت پیش‌فرض روشن است.

---

## پنل ادمین

- آدرس: `/admin` (یا از طریق منوی مخفی در سایت)
- ورود با رمز تعریف‌شده در `ADMIN_PASSWORD`
- قابلیت‌ها:
  - مدیریت کامل محصولات و مقالات
  - مشاهده و تغییر وضعیت سفارش‌ها
  - مدیریت نظرات، کوپن‌ها و اعلان موجودی
  - تنظیمات فروشگاه (شماره تماس، تخفیف، GA Measurement ID و ...)
  - آپلود تصویر مقاله و محصول

---

## APIها

تمام درخواست‌های API از پیشوند `/api` استفاده می‌کنند.

| متد | مسیر | توضیح |
|-----|------|-------|
| GET | `/api/bootstrap` | دریافت محصولات، مقالات، تنظیمات و ... |
| GET/POST/PATCH | `/api/products` | مدیریت محصولات |
| GET/POST/PATCH | `/api/articles` | مدیریت مقالات |
| GET/POST/PATCH | `/api/orders` | ثبت و پیگیری سفارش |
| POST | `/api/advisor` | مشاور هوشمند تناسب اندام |
| ... | سایر endpointها | نظرات، کوپن، restock و ... |

در محیط Cloudflare از KV به‌عنوان ذخیره‌سازی استفاده می‌شود. در حالت محلی از فایل‌های `data/store.json` و `data/sessions.json`.

---

## SEO و PWA

- Schema.org: `Product`, `Article`, `BreadcrumbList`, `SearchAction`
- Open Graph و Twitter Card دینامیک
- Canonical URL
- `robots.txt` و `sitemap.xml` تولیدشده توسط Worker
- Service Worker با استراتژی کش قوی برای استاتیک‌ها
- پشتیبانی کامل از PWA (قابل نصب روی موبایل)

---

## پیشنهادهای محتوایی پس از دیپلوی

1. برای هر مقاله یک تصویر شاخص با کیفیت قرار دهید.
2. هفته‌ای حداقل ۲ مقاله منتشر کنید و در هر مقاله به ۳ محصول لینک دهید.
3. Measurement ID گوگل آنالیتیکس را در تنظیمات پنل ادمین وارد کنید.
4. شماره واتساپ و اینستاگرام را در تنظیمات به‌روز نگه دارید.
5. از قابلیت «محصولات مرتبط» داخل مقالات برای افزایش لینک داخلی استفاده کنید.

---

## لایسنس

این پروژه برای استفاده شخصی و تجاری فروشگاه باربی باش توسعه یافته است.  
تمام حقوق محفوظ است © باربی باش

---

**ساخته‌شده با ❤️ برای رشد فروشگاه تخصصی مکمل‌های لاغری**

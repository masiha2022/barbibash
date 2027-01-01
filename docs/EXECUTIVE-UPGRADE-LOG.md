# سند اجرایی زنده ارتقای باربی باش
**آخرین به‌روزرسانی:** ۱۴۰۵/۱۰/۱۱ – ادامه کار (فاز ۱ + شروع فاز ۲)  
**وضعیت فعلی:** فایل‌های اصلاحی فاز ۱ آماده | فایل‌های فاز ۲ (Analytics) اضافه شد  
**مخزن:** https://github.com/masiha2022/barbibash  
**دمو:** https://barbibash.bashbarbi10.workers.dev/

> این فایل باید بعد از هر قدم به‌روز شود تا نفر بعدی بتواند ادامه دهد.

---

## وضعیت کلی پروژه

| مورد | مقدار فعلی |
|------|------------|
| نسخه بسته اصلاحی | 1.1 |
| آخرین فاز تکمیل‌شده (کد) | فاز ۱ (فایل‌ها آماده – اعمال در مخزن هنوز انجام نشده) |
| فاز جاری | فاز ۱ اعمال + فاز ۲ Analytics |
| برنچ پیشنهادی | `upgrade/phase-1-performance` سپس `upgrade/phase-2-analytics` |
| مسئول فعلی | — |
| نمره Lighthouse Mobile (قبل) | ثبت نشده – باید قبل از اعمال گرفته شود |
| نمره Lighthouse Mobile (بعد از فاز ۱) | — |

---

## لاگ تغییرات (جدیدترین بالا)

### [۱۴۰۵/۱۰/۱۱ – ادامه] – افزودن فاز ۲ Analytics
- اضافه شدن `src/utils/analytics.ts` (eventهای استاندارد view_item, add_to_cart, begin_checkout, generate_lead, search)
- سازگار با `api.trackEvent` موجود و GA4
- راهنمای فاز ۲ در `upgrades/phase-2/README.md`
- نسخه بسته به 1.1 افزایش یافت

### [۱۴۰۵/۱۰/۱۱] – ایجاد بسته اصلاحی اولیه (فاز ۱)
- ساخت ساختار فولدر مطابق مخزن گیت‌هاب
- `src/components/OptimizedImage.tsx` (پشتیبانی picture + WebP/AVIF)
- `public/sw.js` (Cache-First / Network-First بهبودیافته)
- `src/utils/performance.ts`
- سند اجرایی زنده + ۲۰۰ نقطه کامل

---

## نقشه فازها و وضعیت

| فاز | نام | وضعیت | تاریخ شروع | تاریخ پایان | برنچ | فایل‌های مرتبط در این بسته |
|-----|-----|--------|------------|-------------|------|---------------------------|
| ۰ | Baseline + اندازه‌گیری | ☐ | | | upgrade/baseline | — |
| ۱ | Performance & Media | 🔄 فایل‌ها آماده | | | upgrade/phase-1-performance | `src/components/OptimizedImage.tsx`, `public/sw.js`, `src/utils/performance.ts` |
| ۲ | Analytics کامل | 🔄 فایل‌ها آماده | | | upgrade/phase-2-analytics | `src/utils/analytics.ts` |
| ۳ | SEO فنی + Schema | ☐ | | | | |
| ۴ | Accessibility WCAG 2.2 | ☐ | | | | |
| ۵ | Conversion & Trust | ☐ | | | | |
| ۶ | مقیاس‌پذیری | ☐ | | | | |

---

## دستورالعمل به‌روزرسانی این سند

1. بعد از هر کار، تاریخ و شرح را در **لاگ تغییرات** بنویسید.
2. وضعیت فاز را در جدول تغییر دهید (☐ → 🔄 → ✅).
3. فایل‌های جدید را در ستون مربوطه ذکر کنید.
4. نمرات Lighthouse را ثبت کنید.
5. این فایل را همراه کد در همان PR قرار دهید.

---

## قدم بعدی فوری (برای مجری)

### الف) اعمال فاز ۱
1. برنچ `upgrade/phase-1-performance` بسازید.
2. فایل‌های زیر را جایگزین/اضافه کنید:
   - `src/components/OptimizedImage.tsx`
   - `public/sw.js`
   - `src/utils/performance.ts` (جدید)
3. Lighthouse بگیرید و نتیجه را اینجا ثبت کنید.
4. PR بزنید.

### ب) اعمال فاز ۲
1. برنچ `upgrade/phase-2-analytics` (یا ادامه همان برنچ).
2. `src/utils/analytics.ts` را اضافه کنید.
3. در نقاط کلیدی (ProductCard، CartDrawer، FloatingWhatsApp، صفحه محصول) توابع `trackViewItem` / `trackAddToCart` / `trackGenerateLead` را فراخوانی کنید.
4. در تنظیمات فروشگاه مطمئن شوید `gaMeasurementId` پر شده.
5. این سند را به‌روز کنید.

---

**نگهدارنده سند:** هر کسی که روی ارتقا کار می‌کند موظف است این فایل را زنده نگه دارد.

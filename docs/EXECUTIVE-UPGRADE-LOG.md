# سند اجرایی زنده ارتقای باربی باش
**آخرین به‌روزرسانی:** ۱۴۰۵/۱۰/۱۱ – ادامه (فاز ۱ + ۲ + ۳)  
**وضعیت فعلی:** فایل‌های اصلاحی فاز ۱، ۲ و ۳ آماده  
**مخزن:** https://github.com/masiha2022/barbibash  
**دمو:** https://barbibash.bashbarbi10.workers.dev/

> این فایل باید بعد از هر قدم به‌روز شود تا نفر بعدی بتواند ادامه دهد.

---

## وضعیت کلی پروژه

| مورد | مقدار فعلی |
|------|------------|
| نسخه بسته اصلاحی | 1.2 |
| آخرین فاز تکمیل‌شده (کد) | فاز ۱ و ۲ و ۳ (فایل‌ها آماده – اعمال در مخزن هنوز انجام نشده) |
| فاز جاری | اعمال فاز ۱ → ۲ → ۳ |
| برنچ‌های پیشنهادی | `upgrade/phase-1-performance` → `phase-2-analytics` → `phase-3-seo` |
| مسئول فعلی | — |
| نمره Lighthouse Mobile (قبل) | ثبت نشده |
| نمره Lighthouse Mobile (بعد) | — |

---

## لاگ تغییرات (جدیدترین بالا)

### [۱۴۰۵/۱۰/۱۱ – ادامه ۲] – فاز ۳ SEO/Schema
- اضافه شدن `src/utils/seo.enhanced.ts` (Product Schema تقویت‌شده + CollectionPage/ItemList)
- راهنمای فاز ۳ در `upgrades/phase-3/README.md`
- نسخه بسته به 1.2

### [۱۴۰۵/۱۰/۱۱ – ادامه ۱] – فاز ۲ Analytics
- `src/utils/analytics.ts` (view_item, add_to_cart, begin_checkout, generate_lead, search)
- راهنمای فاز ۲

### [۱۴۰۵/۱۰/۱۱] – فاز ۱ Performance
- `src/components/OptimizedImage.tsx`
- `public/sw.js`
- `src/utils/performance.ts`
- سند اجرایی + ۲۰۰ نقطه کامل

---

## نقشه فازها و وضعیت

| فاز | نام | وضعیت | فایل‌های مرتبط |
|-----|-----|--------|----------------|
| ۰ | Baseline | ☐ | — |
| ۱ | Performance & Media | 🔄 فایل‌ها آماده | OptimizedImage.tsx, sw.js, performance.ts |
| ۲ | Analytics | 🔄 فایل‌ها آماده | analytics.ts |
| ۳ | SEO & Schema | 🔄 فایل‌ها آماده | seo.enhanced.ts |
| ۴ | Accessibility | ☐ | — |
| ۵ | Conversion & Trust | ☐ | — |
| ۶ | مقیاس‌پذیری | ☐ | — |

---

## قدم بعدی فوری

1. **فاز ۱ را اعمال کنید** (جایگزینی OptimizedImage + sw.js + performance.ts) و Lighthouse ثبت کنید.
2. **فاز ۲** را با فراخوانی توابع analytics در ProductCard / Cart / WhatsApp اعمال کنید.
3. **فاز ۳** را با ادغام seo.enhanced و تست Rich Results انجام دهید.
4. بعد از هر فاز این سند را به‌روز کنید (وضعیت ✅ + تاریخ + نمرات).

---

**نگهدارنده:** هر مجری موظف است این فایل را زنده نگه دارد.

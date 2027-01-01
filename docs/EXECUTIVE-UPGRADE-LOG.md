# سند اجرایی زنده ارتقای باربی باش
**آخرین به‌روزرسانی:** ۱۴۰۵/۱۰/۱۱ – ادامه (فاز ۱ تا ۵)  
**وضعیت فعلی:** فایل‌های اصلاحی فاز ۱ تا ۵ آماده  
**مخزن:** https://github.com/masiha2022/barbibash  
**دمو:** https://barbibash.bashbarbi10.workers.dev/

> این فایل باید بعد از هر قدم به‌روز شود تا نفر بعدی بتواند ادامه دهد.

---

## وضعیت کلی پروژه

| مورد | مقدار فعلی |
|------|------------|
| نسخه بسته اصلاحی | 1.3 |
| فازهای دارای فایل | ۱ Performance · ۲ Analytics · ۳ SEO · ۴ A11y · ۵ Conversion |
| اعمال در مخزن اصلی | هنوز انجام نشده |
| برنچ‌های پیشنهادی | upgrade/phase-1-… تا phase-5-… |
| نمره Lighthouse (قبل) | ثبت نشده |

---

## لاگ تغییرات (جدیدترین بالا)

### [۱۴۰۵/۱۰/۱۱ – ادامه ۳] – فاز ۴ و ۵
- `src/utils/a11y.ts` (focus trap, Escape, announce, reduced-motion)
- `src/utils/cartRecovery.ts` (ذخیره/بازیابی سبد + پیام واتساپ)
- راهنماهای phase-4 و phase-5
- نسخه بسته 1.3

### [۱۴۰۵/۱۰/۱۱ – ادامه ۲] – فاز ۳ SEO
- `src/utils/seo.enhanced.ts`

### [۱۴۰۵/۱۰/۱۱ – ادامه ۱] – فاز ۲ Analytics
- `src/utils/analytics.ts`

### [۱۴۰۵/۱۰/۱۱] – فاز ۱ Performance
- OptimizedImage.tsx · sw.js · performance.ts · ۲۰۰ نقطه

---

## نقشه فازها

| فاز | نام | وضعیت فایل | مسیرهای کلیدی |
|-----|-----|------------|----------------|
| ۱ | Performance | 🔄 آماده | src/components/OptimizedImage.tsx · public/sw.js · src/utils/performance.ts |
| ۲ | Analytics | 🔄 آماده | src/utils/analytics.ts |
| ۳ | SEO & Schema | 🔄 آماده | src/utils/seo.enhanced.ts |
| ۴ | Accessibility | 🔄 آماده | src/utils/a11y.ts |
| ۵ | Conversion | 🔄 آماده | src/utils/cartRecovery.ts |
| ۶ | مقیاس‌پذیری | ☐ | — |

---

## قدم بعدی برای مجری

1. فاز ۱ را اعمال و Lighthouse ثبت کنید.  
2. فاز ۲ تا ۵ را به ترتیب با راهنماهای `upgrades/phase-*/README.md` اعمال کنید.  
3. بعد از هر فاز این سند را با تاریخ و وضعیت ✅ به‌روز کنید.

**نگهدارنده سند:** مجری فعلی

# فاز ۱ – Performance & Media
**وضعیت:** آماده اجرا  
**برنچ پیشنهادی:** `upgrade/phase-1-performance`

## فایل‌های این فاز که باید اعمال شوند

| فایل در این بسته | مسیر هدف در مخزن گیت‌هاب | عمل |
|------------------|---------------------------|-----|
| `src/components/OptimizedImage.tsx` | `src/components/OptimizedImage.tsx` | جایگزین کامل |
| `public/sw.js` | `public/sw.js` | جایگزین کامل |
| `src/utils/performance.ts` | `src/utils/performance.ts` | فایل جدید (اضافه شود) |

## ترتیب کار

1. برنچ بسازید: `git checkout -b upgrade/phase-1-performance`
2. فایل‌های بالا را کپی/جایگزین کنید.
3. در `main.tsx` یا `App.tsx` در صورت تمایل `reportWebVitals` را فراخوانی کنید.
4. `npm run build` و تست Lighthouse.
5. نتیجه را در `docs/EXECUTIVE-UPGRADE-LOG.md` ثبت کنید.
6. PR بزنید.

## بعد از اتمام این فاز
سند اجرایی را به‌روز کنید و به فاز ۲ بروید.

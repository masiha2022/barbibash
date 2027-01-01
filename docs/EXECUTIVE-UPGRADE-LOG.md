# سند اجرایی زنده ارتقای باربی باش
**آخرین به‌روزرسانی:** ۱۴۰۵/۱۰/۱۱ – نسخه 1.6  
**وضعیت:** Patch واقعی CartDrawer + شفاف‌سازی موارد ازقبل‌موجود  
**باقی‌مانده برای کد:** فاز ۶ و ۷ (نقشه) | **باقی‌مانده برای اثر:** اعمال + دیپلوی  

---

## نسخه 1.6 – چه عوض شد

### کشف مهم
- `ProductDetailModal` از قبل نوار چسبان موبایل دارد → StickyAddToCartBar تکراری بود.
- `FreeShippingProgress` در مخزن بود ولی **داخل CartDrawer استفاده نمی‌شد**.

### اقدام 1.6
- `src/components/CartDrawer.tsx` پچ‌شده: نمایش `FreeShippingProgress` در سبد
- `FreeShippingProgress.tsx` در بسته قرار گرفت
- `upgrades/APPLY-NOW.md` برای اعمال فوری

---

## پیشرفت واقعی

| لایه | درصد |
|------|------|
| تحلیل ۲۰۰ نقطه | 100% |
| فایل اصلاحی آماده | ~75% |
| Patch قابل‌اعمال مستقیم (CartDrawer) | انجام شد |
| Merge در GitHub | 0% |
| Deploy روی workers.dev | 0% |

**تا دیپلوی نشود، دمو تغییر نمی‌کند.**

---

## فازها

| فاز | فایل | اعمال در production |
|-----|------|---------------------|
| ۱ Performance | OptimizedImage, sw | ❌ |
| ۲ Analytics | analytics.ts | ❌ |
| ۳ SEO | seo.enhanced | ❌ |
| ۴ A11y | a11y.ts | ❌ |
| ۵ Conversion | cartRecovery + CartDrawer patch | ❌ |
| ۶ Scale | نقشه | — |
| ۷ Advanced | نقشه | — |

---

## قدم بعدی
1. اعمال `CartDrawer.tsx` پچ‌شده (APPLY-NOW.md)
2. `npm run cf:deploy`
3. باز کردن سبد روی دمو و تأیید نوار ارسال رایگان
4. ثبت ✅ در این سند

# فاز ۵ – Conversion & Trust (ریکاوری سبد + واتساپ)
**برنچ پیشنهادی:** `upgrade/phase-5-conversion`

## فایل

| فایل | مسیر هدف | عمل |
|------|----------|-----|
| `src/utils/cartRecovery.ts` | `src/utils/cartRecovery.ts` | جدید |

## کارهای اصلی

1. فایل `cartRecovery.ts` را اضافه کنید.
2. در مدیریت سبد (Cart context / state):
   - به‌جای نوشتن مستقیم در localStorage از `saveCart` / `loadCart` استفاده کنید.
3. هنگام لود اپ:
   - اگر سبد موجود بود و `isCartStale()` نبود، می‌توانید یک toast «سبد قبلی شما بازیابی شد» نشان دهید.
4. دکمه نهایی واتساپ:
   - از `buildWhatsAppCartMessage` + `buildWhatsAppLink` استفاده کنید تا پیام کامل‌تر شود.
5. بعد از کلیک موفق واتساپ، اختیاری: سبد را پاک نکنید یا وضعیت «در انتظار تأیید» ذخیره کنید.
6. با `trackGenerateLead` از فاز ۲ ترکیب کنید.
7. سند اجرایی را به‌روز کنید.

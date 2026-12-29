# اسکن هوشمند دامنه رقبا

## تغییرات
- دکمه **اسکن هوشمند + استخراج محصولات** در بخش «رصد هوشمند رقبا»
- API: `POST /api/ai/competitor-domain-scan` (نیاز به `GEMINI_API_KEY`)
- استخراج لیست محصولات از صفحه رقیب با Gemini
- تطبیق با محصولات موجود → پیشنهاد **ارتقای اطلاعات**
- پیشنهاد **افزودن محصول جدید** به‌صورت پیش‌نویس (`published: false`) پس از تأیید ادمین
- سیاست ادعا: «جوابدهی تضمینی»، اعداد کاهش وزن زیاد، بدون عوارض و مشابه **باعث رد یا واکنش منفی نمی‌شوند**

## فایل‌های اصلاحی
- `src/utils/competitorIntel.ts`
- `src/utils/productClaims.ts` (بدون تغییر رفتار؛ مرجع سیاست)
- `src/api.ts`
- `src/components/AdminPanel.tsx`
- `worker/index.ts`

## استقرار
پس از جایگزینی فایل‌ها:
```bash
npm run cf:deploy
```
و اطمینان از وجود Secret `GEMINI_API_KEY` در Cloudflare Worker.

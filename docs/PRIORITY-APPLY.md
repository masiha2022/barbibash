# راهنمای اولویت اعمال بسته ارتقا

## فاز ۱ — امروز (تأثیر فوری روی اعتماد و فروش)

| فایل مقصد | فایل بسته |
|-----------|-----------|
| `src/components/SkeletonCard.tsx` | `src/components/SkeletonCard.tsx` |
| `src/components/LowStockBadge.tsx` | `src/components/LowStockBadge.tsx` |
| `src/components/FreeShippingProgress.tsx` | `src/components/FreeShippingProgress.tsx` |
| `src/components/FloatingWhatsApp.tsx` | `src/components/FloatingWhatsApp.tsx` |
| `src/components/MedicalDisclaimer.tsx` | `src/components/MedicalDisclaimer.tsx` |
| `src/utils/schema.ts` | `src/utils/schema.ts` |
| `src/utils/tracking.ts` | `src/utils/tracking.ts` |
| `public/robots.txt` | `public/robots.txt` |
| `public/_headers` | `09-security/_headers` |

## فاز ۲ — CRO

| فایل | توضیح |
|------|--------|
| `04-cro/CountdownTimer.tsx` | در هدر یا کنار قیمت محصولات تخفیف‌دار ایمپورت کنید |
| `04-cro/ExitIntentPopup.tsx` | در App.tsx نزدیک ریشه قرار دهید |

## فاز ۳ — اعتماد و موبایل

| فایل | توضیح |
|------|--------|
| `05-trust/TrustCounter.tsx` | در هدر یا کنار هیرو |
| `06-mobile-pwa/safe-area.css` | در CSS اصلی ایمپورت شود |

## فاز ۴ — محتوا و بازاریابی

- `10-content-ops/product-description-template.md` را به عنوان استاندارد تیم محتوا استفاده کنید.
- `08-marketing/whatsapp-message-templates.ts` را در CartDrawer و OrderTrackModal استفاده کنید.

## نکات فنی

1. پس از جایگزینی فایل‌ها: `npm run build`
2. سپس: `npx wrangler deploy`
3. Measurement ID گوگل آنالیتیکس را در پنل ادمین تنظیم کنید.
4. برای AdminPanel و App.tsx تغییرات تدریجی با استفاده از helperهای `02-performance/lazyHelpers.ts` انجام دهید (جداسازی کامل در این بسته انجام نشده تا ریسک باگ کاهش یابد).

## پوشش ۱۰۰ پیشنهاد

تقریباً تمام ۱۰۰ پیشنهاد یا به‌صورت کد پیاده‌سازی شده‌اند یا به‌صورت قالب/راهنما/helper آماده هستند. موارد نیازمند زیرساخت خارجی (Push Notification واقعی، Heatmap، A/B تست سروری) به‌صورت اسکلت + مستند باقی مانده‌اند.

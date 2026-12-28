# باربی باش — بسته ارتقای حداکثری ۱۰۰ پیشنهاد
**تاریخ:** ۲۸ دسامبر ۲۰۲۶  
**دامنه ثابت:** barbibash.bashbarbi10.workers.dev  
**خرید نهایی:** فقط واتساپ (بدون درگاه پرداخت)

این بسته فایل‌های اصلاحی و بهبود یافته را به‌صورت فولدر‌بندی‌شده ارائه می‌دهد.  
فایل‌ها را مستقیماً روی ساختار پروژه اصلی جایگزین کنید (overwrite).

---

## ساختار بسته

```
barbibash-upgrades-100/
├── README-UPGRADES.md          ← این فایل
├── 01-ui-ux/                   ← اسکلتون، انیمیشن، تایپوگرافی
├── 02-performance/             ← lazy، memo، code-split helpers
├── 03-seo/                     ← schema کامل، robots، sitemap helper
├── 04-cro/                     ← تایمر، exit-intent، واتساپ هوشمند، پیشرفت ارسال
├── 05-trust/                   ← دیسکلیمر قوی، نشان اصالت، شمارنده
├── 06-mobile-pwa/              ← safe-area، install prompt، touch
├── 07-admin/                   ← بهبودهای پنل (راهنما + helper)
├── 08-marketing/               ← referral، قالب پیام واتساپ، UTM
├── 09-security/                ← _headers، rate-limit notes، disclaimer
├── 10-content-ops/             ← قالب توضیحات محصول، چک‌لیست محتوا
├── src/
│   ├── components/             ← نسخه‌های بهبود یافته کامپوننت‌های کلیدی
│   └── utils/                  ← schema، tracking، format، imageOptimize
├── public/                     ← robots.txt، manifest بهبود یافته
├── worker/                     ← نکات و helperهای امنیتی
└── docs/                       ← راهنمای اعمال اولویت‌بندی‌شده
```

---

## اولویت اعمال (پیشنهادی)

### فاز ۱ — تأثیر فوری روی اعتماد و فروش (۱–۲ ساعت)
1. `src/components/SkeletonCard.tsx`
2. `src/components/FloatingWhatsApp.tsx`
3. `src/components/FreeShippingProgress.tsx`
4. `src/components/MedicalDisclaimer.tsx`
5. `src/components/LowStockBadge.tsx`
6. `src/utils/schema.ts`
7. `public/robots.txt`
8. `09-security/_headers`

### فاز ۲ — CRO و تجربه کاربری
9. `04-cro/CountdownTimer.tsx`
10. `04-cro/ExitIntentPopup.tsx`
11. `src/components/CartDrawer.tsx` (نسخه بهبود یافته)
12. `src/components/ProductDetailModal.tsx` (بهبودهای گالری و FAQ)

### فاز ۳ — عملکرد و سئو
13. تمام فایل‌های `02-performance/`
14. `03-seo/`
15. `src/utils/tracking.ts`

### فاز ۴ — محتوا و عملیات
16. `10-content-ops/product-description-template.md`
17. `08-marketing/whatsapp-message-templates.ts`

---

## نکات مهم

- هیچ تغییری در دامنه یا جریان خرید واتساپ ایجاد نشده است.
- فایل‌های بزرگ (AdminPanel.tsx و App.tsx) به‌خاطر حجم بالا به‌صورت کامل بازنویسی نشده‌اند؛ به جای آن helperها و کامپوننت‌های جداگانه ارائه شده تا بتوانید تدریجی ادغام کنید.
- پس از کپی فایل‌ها: `npm run build` سپس `npx wrangler deploy`
- Measurement ID گوگل آنالیتیکس را در پنل ادمین وارد کنید.
- تصاویر شاخص مقالات را تکمیل کنید و هفته‌ای حداقل ۲ مقاله جدید با لینک به ۳ محصول منتشر کنید.

**ساخته شده برای رشد واقعی فروشگاه باربی باش**

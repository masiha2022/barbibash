# اسکن هوشمند دامنه رقبا + پایداری دامنه سفارشی

## مشکل قبلی
دامنه‌های اضافه‌شده با «ارزیابی و افزودن» فقط داخل آرایهٔ حافظهٔ `COMPETITOR_CATALOG` push می‌شدند.
بعد از رفرش صفحه، ماژول دوباره از کد اولیه لود می‌شد و دامنهٔ سفارشی ناپدید می‌شد
(حتی اگر id در localStorage watchlist مانده بود).

## اصلاح
- کلید پایدار: `localStorage.barbibash_competitor_custom_v1` برای پروفایل دامنه‌های سفارشی
- کلید قبلی watchlist: `barbibash_competitor_watchlist_v1` (لیست idهای فعال رصد)
- توابع جدید: `upsertCustomCompetitor` / `loadCustomCompetitors` / `removeCustomCompetitor` / `getFullCatalog` / `findCompetitorById`
- UI دیگر `COMPETITOR_CATALOG.push` نمی‌کند؛ همیشه از `upsertCustomCompetitor` می‌نویسد
- حذف از رصد → حذف از لیست سفارشی پایدار هم انجام می‌شود

## قابلیت اسکن
- دکمه **اسکن هوشمند + استخراج محصولات**
- API: `POST /api/ai/competitor-domain-scan` (نیاز به `GEMINI_API_KEY`)
- استخراج محصولات، ارتقای مشابه، افزودن پیش‌نویس پس از تأیید
- ادعاهای بازاریابی (جوابدهی تضمینی، اعداد کاهش وزن و …) باعث رد نمی‌شوند

## فایل‌ها
```
src/utils/competitorIntel.ts
src/utils/productClaims.ts
src/api.ts
src/components/AdminPanel.tsx
worker/index.ts
docs/COMPETITOR-DOMAIN-SCAN.md
```

## استقرار
جایگزینی فایل‌ها روی ریشهٔ پروژه، سپس:
```bash
npm run cf:deploy
```

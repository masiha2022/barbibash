# فاز ۳ – SEO فنی و Schema
**وضعیت:** فایل‌های کمکی آماده  
**برنچ پیشنهادی:** `upgrade/phase-3-seo`

## فایل این فاز

| فایل در بسته | مسیر پیشنهادی در مخزن | عمل |
|--------------|------------------------|-----|
| `src/utils/seo.enhanced.ts` | `src/utils/seo.enhanced.ts` یا ادغام در `seo.ts` | جدید / ادغام |

## کارهای پیشنهادی فاز ۳

1. **مقایسه و ادغام**  
   فایل `seo.enhanced.ts` را با `src/utils/seo.ts` فعلی diff کنید.  
   توابع `injectProductPageSchemaEnhanced` و `injectCategoryItemListSchema` را اضافه یا جایگزین کنید.

2. **صفحه محصول**  
   در جایی که جزئیات محصول باز می‌شود، به جای نسخه قبلی از نسخه enhanced استفاده کنید.

3. **صفحه لیست / فیلتر**  
   هنگام تغییر دسته یا فیلتر، `injectCategoryItemListSchema` را صدا بزنید تا ItemList برای گوگل تولید شود.

4. **قیمت در Schema**  
   بررسی کنید قیمت ذخیره‌شده تومان است یا ریال. مقدار `price` و `priceCurrency: 'IRR'` را یکسان کنید تا Rich Result خراب نشود.

5. **متا و Canonical**  
   توابع `updatePageMeta` فعلی را نگه دارید؛ فقط Schema را تقویت کنید.

6. **تست**  
   - [ ] Rich Results Test گوگل برای یک صفحه محصول  
   - [ ] بررسی FAQ و AggregateRating  
   - [ ] ایندکس شدن URLهای `/product/...`

7. بعد از اعمال، `docs/EXECUTIVE-UPGRADE-LOG.md` را به‌روز کنید.

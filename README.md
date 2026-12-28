# ارتقا: صفحات مستقل + صفحه محصول حرفه‌ای + فوتر مینیمال

## مسیرها
| مسیر | نقش |
|------|-----|
| `/` | فروشگاه (خلوت) |
| `/product/:id` | صفحه محصول با فضای بیشتر برای محتوا |
| `/article/:id` | صفحه مقاله |
| `/journal` | **همه مقالات** |
| `/advisor` | **مشاور هوشمند (صفحه جدا)** |
| `/admin` | پنل |

## فایل‌های جایگزین
```
src/App.tsx
src/utils/routes.ts
src/utils/format.ts
src/components/ProductDetailModal.tsx
src/components/ArticleModal.tsx
src/components/JournalPage.tsx
src/components/AdvisorPage.tsx          ← جدید
src/tag-fancy.css                       ← محتوا را به index.css اضافه کنید
worker/index.ts
```

### استایل برچسب
محتوای `src/tag-fancy.css` را در انتهای `src/index.css` پیست کنید (یا `@import './tag-fancy.css';`).

## بعد از آپلود
```bash
npm run build && npx wrangler deploy
```
Purge کش Cloudflare + Unregister سرویس‌ورکر.

## مدیریت محتوا / AI
محصول و مقاله همچنان از پنل/API؛ صفحه جدید با `id` جدید خودکار در دسترس است.

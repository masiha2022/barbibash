# ارتقا: صفحات مستقل محصول و مقاله

## چه چیزی تغییر کرد؟

| مسیر | نقش |
|------|-----|
| `/` | صفحه اصلی فروشگاه (خلوت؛ ۲ مقاله) |
| `/product/:id` | صفحه مستقل محصول |
| `/article/:id` | صفحه مستقل مقاله |
| `/journal` | آرشیو همه مقالات |
| `/admin` | پنل مدیریت (بدون تغییر) |

- لینک‌های قدیمی `?product=` و `?article=` به‌صورت خودکار به مسیر تمیز ریدایرکت می‌شوند.
- **مدیریت محتوا و AI:** محصولات و مقالات همچنان فقط از API/KV و پنل ادمین می‌آیند. افزودن/حذف/ویرایش در ادمین همان‌طور کار می‌کند؛ صفحه جدید برای id جدید بدون تغییر کد ساخته می‌شود.
- خرید نهایی همچنان واتساپ است.

## فایل‌هایی که باید جایگزین شوند

```
src/App.tsx
src/utils/routes.ts          ← جدید
src/components/ProductDetailModal.tsx
src/components/ArticleModal.tsx
src/components/JournalPage.tsx   ← جدید
worker/index.ts              ← sitemap با URLهای /product و /article + پشتیبانی HEAD
```

## بعد از آپلود

```bash
npm run build
npx wrangler deploy
```

سپس در Cloudflare: Caching → Purge Everything  
و Service Worker مرورگر را Unregister کنید.

## تست

1. از صفحه اصلی روی یک محصول کلیک کنید → URL باید `/product/...` شود.
2. «مشاهده همه مقالات» → `/journal`
3. یک مقاله → `/article/...`
4. لینک قدیمی: `/?product=slim-boost` باید به `/product/slim-boost` برود.
5. در ادمین یک محصول/مقاله جدید بسازید → بدون دیپلوی مجدد کد، صفحه آن با id جدید در دسترس است.

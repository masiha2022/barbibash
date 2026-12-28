# راهنمای نصب – بسته با مسیر صحیح

## ساختار این زیپ

```
src/
  utils/
    lazyHelpers.ts
  components/
    OptimizedImage.tsx
    Badge.tsx
    ProductCard.tsx
    CountdownTimer.tsx
    ExitIntentPopup.tsx
    FreeShippingProgress.tsx
.github/workflows/
  cleanup-extra-files.yml   ← ورک‌فلو قوی‌تر
scripts/cleanup/
  apply-cleanup.py
docs/
  INSTALL.md
vite.config.performance.ts  ← اختیاری (ادغام دستی با vite.config.ts)
```

## نصب

1. محتویات این زیپ را روی ریشه ریپو extract کن (پوشه‌های `src/` و `.github/` و `scripts/` و `docs/` ادغام می‌شوند).

2. فایل‌های داخل `src/utils` و `src/components` به مسیر درست می‌روند.

3. ورک‌فلو جدید جایگزین نسخه قبلی می‌شود.

4. (اختیاری) `vite.config.performance.ts` را با `vite.config.ts` فعلی ادغام کن.

5. بعد از اطمینان از ادغام، ورک‌فلو Cleanup را اجرا کن:
   - اول `dry_run = true`
   - بعد `dry_run = false` + در صورت تمایل `delete_fix_packages = true` تا پوشه‌های اصلاحی ریشه هم پاک شوند.

## بعد از نصب
```bash
npm install
npm run build
npm run cf:deploy
```
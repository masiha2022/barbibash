# راهنمای نصب بسته‌های اصلاحی BarbiBash

## ساختار بسته

```
barbibash-fixes/
├── 01-performance/          # بهینه‌سازی عملکرد
│   ├── lazyHelpers.ts
│   ├── OptimizedImage.tsx
│   └── vite.config.performance.ts
├── 02-ui-ux/                # بهبود رابط کاربری
│   ├── Badge.tsx
│   └── ProductCard.tsx
├── 03-features-cro/         # ویژگی‌های افزایش تبدیل
│   ├── CountdownTimer.tsx
│   ├── ExitIntentPopup.tsx
│   └── FreeShippingProgress.tsx
├── 04-cleanup-workflow/     # حذف خودکار فایل‌های اضافی
│   ├── cleanup-extra-files.yml
│   ├── scripts/apply-cleanup.py
│   └── docs/CLEANUP-WORKFLOW.md
└── 05-docs/
    └── INSTALL.md           # همین فایل
```

## مراحل نصب

### ۱. Performance
```bash
# کپی helperها
cp 01-performance/lazyHelpers.ts src/utils/
cp 01-performance/OptimizedImage.tsx src/components/

# جایگزین کردن vite.config (یا ادغام دستی)
cp 01-performance/vite.config.performance.ts vite.config.ts
```

سپس در `App.tsx` مودال‌های سنگین را با `lazyNamed` لود کنید (نمونه در کامنت فایل lazyHelpers.ts).

### ۲. UI/UX
```bash
cp 02-ui-ux/Badge.tsx src/components/
cp 02-ui-ux/ProductCard.tsx src/components/
```

### ۳. CRO Features
```bash
cp 03-features-cro/*.tsx src/components/
```

در `App.tsx` یا کامپوننت اصلی:
- `<ExitIntentPopup />` را اضافه کنید
- `<CountdownTimer endsAt="..." />` روی محصولات تخفیف‌دار
- `<FreeShippingProgress />` داخل CartDrawer

### ۴. Cleanup Workflow
```bash
mkdir -p .github/workflows scripts/cleanup docs
cp 04-cleanup-workflow/cleanup-extra-files.yml .github/workflows/
cp 04-cleanup-workflow/scripts/apply-cleanup.py scripts/cleanup/
cp 04-cleanup-workflow/docs/CLEANUP-WORKFLOW.md docs/
```

سپس از Actions → Cleanup اجرا کنید (اول dry-run).

## بعد از نصب
```bash
npm install
npm run build
npm run cf:deploy
```

## نکات
- تصاویر محصول را فقط از `public/images/products/` ارجاع دهید.
- پس از اجرای cleanup، root-level webpها حذف می‌شوند.
# Cleanup Workflow — BarbiBash

## فایل‌های اضافی شناسایی‌شده

| نوع | مسیر | دلیل حذف |
|-----|------|----------|
| تصاویر تکراری | `*.webp` در ریشه ریپو | کپی از `public/images/products/` |
| پوشه‌های موقت ارتقا | `01-ui-ux` … `10-content-ops` | بسته‌های موقت پیشنهادات که باید ادغام شوند |
| پوشه upgrades | `upgrades/` | پس از ادغام محتوا دیگر لازم نیست |
| فایل‌های موقت | برخی mdهای موقت ارتقا | پس از ادغام |

## نحوه استفاده از ورک‌فلو

1. فایل‌های این بسته را در ریشه ریپو کپی کنید:
   ```
   .github/workflows/cleanup-extra-files.yml
   scripts/cleanup/apply-cleanup.py
   docs/CLEANUP-WORKFLOW.md
   ```

2. از GitHub → Actions → **Cleanup extra repository files** اجرا کنید.

3. ابتدا با `dry_run = true` اجرا کنید تا لیست فایل‌ها را ببینید.

4. سپس با `dry_run = false` اجرا کنید تا حذف و کامیت انجام شود.

## اجرای محلی

```bash
python scripts/cleanup/apply-cleanup.py --dry-run
python scripts/cleanup/apply-cleanup.py --apply
```

## نکات ایمنی

- همیشه اول dry-run بزنید.
- پس از حذف، `npm run build` و `npm run cf:deploy` را تست کنید.
- تصاویر محصول باید فقط از مسیر `public/images/products/` سرو شوند.
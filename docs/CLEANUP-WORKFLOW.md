# ورکفلو پاکسازی فایل‌های اضافی

## فولدربندی

```
.github/workflows/cleanup-extra-files.yml   # اجرای دستی در GitHub Actions
scripts/cleanup/cleanup-extra-files.yaml    # مانیفست مسیرها و دلایل
scripts/cleanup/apply-cleanup.py            # اسکریپت local / CI
docs/CLEANUP-WORKFLOW.md                    # این راهنما
```

## اجرای محلی

```bash
# فقط لیست
python3 scripts/cleanup/apply-cleanup.py --list

# dry-run
python3 scripts/cleanup/apply-cleanup.py

# اعمال
python3 scripts/cleanup/apply-cleanup.py --execute
```

وابستگی: `pip install pyyaml`

## اجرای GitHub Actions

1. در GitHub برو به **Actions**
2. workflow با نام **Cleanup extra repository files**
3. **Run workflow**
4. ابتدا `dry_run = true` برای گزارش
5. سپس `dry_run = false` تا branch + Pull Request ساخته شود

هرگز به‌صورت push خودکار روی `main` حذف نمی‌کند؛ فقط PR.

## محافظت‌شده

`src/`، `public/`، `worker/`، تنظیمات بیلد و `server.ts` در مانیفست حذف نمی‌شوند.

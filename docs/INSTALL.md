# نصب بسته رفرال باربی‌باش

## محتویات
```
src/App.tsx
src/utils/referral.ts
src/types-referral.ts
src/components/ReferralModal.tsx
src/components/ReferralRegister.tsx
src/components/ReferralDashboard.tsx
worker/referral.ts
worker/index.ts
```

## کارها
1. کل پوشه‌های `src/` و `worker/` را روی ریشه ریپو extract/overwrite کنید.
2. `npm run cf:deploy` (یا همان دستور بیلد شما)

## بعد از دیپلوی
- منوی موبایل / فوتر: «باشگاه معرف‌ها / ثبت‌نام»
- لینک تست: `https://SITE/?ref=TESTCODE`
- API: `POST /api/referral/register` ، `GET /api/referral/me?phone=`

## قانون امتیاز
هر ثبت‌نام موفق با کد معرف = ۱٪ تخفیف برای معرف (سقف پیش‌فرض ۳۰٪)

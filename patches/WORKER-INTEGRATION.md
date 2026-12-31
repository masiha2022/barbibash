# نحوه اتصال ماژول رفرال به worker/index.ts

در فایل `worker/index.ts` این تغییرات را اعمال کنید:

## ۱. Import

در بالای فایل (بعد از importهای موجود):

```ts
import { handleReferralRequest } from './referral';
```

## ۲. فراخوانی در مسیر اصلی

جایی که مسیرهای `/api/*` را handle می‌کنید (معمولاً داخل تابع اصلی fetch یا router)، قبل از بقیه منطق API این را اضافه کنید:

```ts
// Referral system
if (pathname.startsWith('/api/referral')) {
  const referralRes = await handleReferralRequest(request, env, pathname);
  if (referralRes) return referralRes;
}
```

مثال کامل‌تر (اگر از الگوی switch یا ifهای پشت‌سرهم استفاده می‌کنید):

```ts
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // ... CORS و asset handling موجود ...

    // ===== Referral =====
    if (pathname.startsWith('/api/referral')) {
      const res = await handleReferralRequest(request, env, pathname);
      if (res) return res;
    }

    // ===== بقیه APIهای موجود شما =====
    // if (pathname.startsWith('/api/products')) ...
    // if (pathname.startsWith('/api/orders')) ...

    // ...
  }
}
```

## ۳. نکات مهم

- مطمئن شوید `BARBIBASH_KV` در env موجود است (طبق wrangler.jsonc فعلی).
- برای امنیت بیشتر، در routeهای ادمین (`/api/referral/settings` و `/api/referral/admin/*`) چک کردن پسورد ادمین را اضافه کنید (مثل بقیه پنل ادمین پروژه).
- بعد از دیپلوی، با `?ref=TEST` تست کنید.

## فایل‌های لازم

- `worker/referral.ts` را کنار `worker/index.ts` قرار دهید.

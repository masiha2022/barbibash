# اگر تغییر نمی‌بینید — راهنمای قطعی

## واقعیت
کد روی سرور آپدیت شده بود، اما:
1. صفحه هنوز بخش‌های زیادی داشت (حالا خیلی بیشتر حذف شدند)
2. Service Worker (PWA) نسخه قدیمی را کش می‌کند

## مراحل اجباری (به ترتیب)

### ۱. کپی فایل‌ها و دیپلوی
```bash
npm run build
npx wrangler deploy
```

### ۲. پاک کردن کش Cloudflare
Dashboard → Caching → Purge Everything

### ۳. پاک کردن Service Worker در مرورگر
1. سایت را باز کنید
2. F12 → Application → Service Workers → Unregister
3. Application → Cache Storage → Delete all
4. Ctrl+Shift+R

یا در Console این را بزنید:
```js
navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()))
caches.keys().then(ks => ks.forEach(k => caches.delete(k)))
location.reload(true)
```

### ۴. تست
- صفحه اصلی باید کوتاه‌تر باشد (بدون برنامه پیشنهادی، بدون بخش اصالت، بدون نوار اعتماد جعلی)
- `/admin` برای پنل
- دکمه «پنل مدیریت» در فروشگاه نباشد

## تغییرات این نسخه (v3)
- حذف کامل Ritual (برنامه پیشنهادی) از صفحه اصلی
- حذف بخش اصالت از صفحه اصلی
- حذف نوار TrustCounter و trust strip زیر هیرو
- حذف بازدیدهای اخیر
- فقط ۶ محصول اول
- فقط ۲ مقاله
- Service Worker → cache v3

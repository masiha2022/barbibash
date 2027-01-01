# ادغام پنل سفارشات حرفه‌ای

## جلوگیری از موازی‌کاری

**این بسته فقط یک فایل جدید می‌سازد:** `src/components/AdminOrdersPanel.tsx`  
جایگزین UI شلوغ داخل `AdminPanel.tsx` است — نسخه موازی از کل AdminPanel ساخته نشده.

### فایل‌های تکراری/موازی موجود در ریپو (پیشنهاد پاکسازی جداگانه)
| مسیر | توصیه |
|------|--------|
| `src/components/FreeShippingProgress.enhanced.tsx` | ادغام در نسخه اصلی یا حذف |
| `src/utils/seo.enhanced.ts` | ادغام در `seo.ts` یا حذف |
| `upgrades/` و چند سند roadmap موازی | یک سند مرجع نگه دارید؛ بقیه archive |
| `docs/EXECUTIVE-ROADMAP-200.md` + `PRODUCT-AUDIT` + `FULL-200` | ادغام به یک رودمپ |

در این Step روی سفارشات تمرکز شده و فایل مشابه دیگری اضافه نشده است.

---

## مراحل ادغام در AdminPanel.tsx

### ۱. ایمپورت
```tsx
import { AdminOrdersPanel } from './AdminOrdersPanel';
```

### ۲. جایگزینی بلوک
کل بلوک:
```tsx
{tab === 'orders' && (
  <div className="space-y-3">
    ... کل UI قدیمی سفارشات تا قبل از tab === 'engagement' ...
  </div>
)}
```
را با این عوض کنید:

```tsx
{tab === 'orders' && (
  <AdminOrdersPanel
    orders={orders}
    setOrders={setOrders}
    onNotify={onNotify}
    downloadAuthedFile={downloadAuthedFile}
    orderStatusFilter={orderStatusFilter}
    setOrderStatusFilter={setOrderStatusFilter}
  />
)}
```

### ۳. state
`orderStatusFilter` / `setOrderStatusFilter` و `orders` / `setOrders` و `receiptPreview` داخلی پنل جدید است (دیگر به state محلی receipt در AdminPanel برای این تب نیاز نیست مگر جای دیگر).

اگر `receiptPreview` فقط برای سفارشات بود می‌توانید state آن را از AdminPanel حذف کنید تا گیج‌کننده نباشد.

### ۴. بیلد
```bash
npm run build && npx wrangler deploy
```

---

## ویژگی‌های UI جدید
- نوار KPI (کل / در انتظار / آماده ارسال / فروش)
- جستجوی کد، نام، موبایل، شهر
- فیلتر وضعیت به‌صورت chip رنگی با شمارنده
- دسکتاپ: جدول تمیز + ردیف بازشونده جزئیات
- موبایل: کارت تاشو
- نشان وضعیت رنگی (pill)
- مودال فیش با تأیید/رد
- CSV، چاپ، پیام واحد ارسال — حفظ شده

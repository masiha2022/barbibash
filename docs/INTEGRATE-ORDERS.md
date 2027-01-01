# پنل سفارشات مرحله‌ای

فقط یک فایل: `src/components/AdminOrdersPanel.tsx` (بدون موازی‌کاری)

## مراحل

| مرحله | وضعیت‌ها | اطلاعات | اقدام |
|-------|----------|---------|-------|
| تأیید سفارش | pending, confirmed | اقلام + تعداد (چک موجودی) + مبلغ | تأیید / لغو / انتقال به بررسی فیش |
| تأیید فیش | payment_review | مبلغ برجسته + اقلام + تصویر فیش | تأیید → آماده ارسال / رد |
| بسته‌بندی | ready_to_ship, shipped | نام، موبایل، آدرس + اقلام + ارسال + مرسوله | ارسال‌شده / تحویل |

هر سفارش یک سطر؛ با باز کردن فقط پنل همان مرحله.

## ادغام

```tsx
import { AdminOrdersPanel } from './AdminOrdersPanel';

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

بلوک قدیمی orders را کامل حذف کنید.

# فاز ۲ – Analytics کامل
**وضعیت:** فایل‌ها آماده  
**برنچ پیشنهادی:** `upgrade/phase-2-analytics`

## فایل این فاز

| فایل در بسته | مسیر هدف در مخزن | عمل |
|--------------|------------------|-----|
| `src/utils/analytics.ts` | `src/utils/analytics.ts` | فایل جدید |

## کارهایی که باید در کد اصلی انجام شود

1. فایل `analytics.ts` را به پروژه اضافه کنید.
2. در کامپوننت‌های زیر توابع را فراخوانی کنید:

### ProductCard / ProductDetail
```ts
import { trackViewItem, trackAddToCart } from '../utils/analytics';

// هنگام نمایش جزئیات محصول:
trackViewItem({ id: product.id, name: product.name, price: product.price, category: product.category });

// هنگام کلیک افزودن به سبد:
trackAddToCart({ id: product.id, name: product.name, price: product.price, quantity: 1 });
```

### CartDrawer / دکمه نهایی واتساپ
```ts
import { trackBeginCheckout, trackGenerateLead } from '../utils/analytics';

trackBeginCheckout({ total, items: cartItemsMapped });
trackGenerateLead({ productId, productName, value: total, source: 'cart_whatsapp' });
```

### FloatingWhatsApp
```ts
trackGenerateLead({ source: 'floating_whatsapp' });
```

### جستجو
```ts
import { trackSearch } from '../utils/analytics';
trackSearch(query);
```

3. مطمئن شوید در تنظیمات فروشگاه `gaMeasurementId` مقدار دارد و اسکریپت gtag در صفحه لود می‌شود.
4. بعد از اعمال، این سند اجرایی را به‌روز کنید و وضعیت فاز ۲ را به ✅ تغییر دهید.

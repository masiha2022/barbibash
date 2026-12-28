# ادغام نوار یک‌ردیفه آمار + اعتماد دو ردیفه

## فایل‌ها
```
src/components/MobileStatsBar.tsx   ← جدید
src/components/ClaimTrustStrip.tsx  ← جایگزین
```

## در App.tsx

### حذف
بلوک‌های جداگانه `TrustCounter` و `CountdownTimer` بالای صفحه (همان‌هایی که دو خط شده‌اند).

### اضافه
```tsx
import { MobileStatsBar } from './components/MobileStatsBar';

// بعد از header، قبل از هیرو:
{view === 'store' && (
  <MobileStatsBar
    ordersToday={/* همان عدد قبلی سفارش امروز */}
    viewersOnline={/* همان عدد بازدید */}
    endsAt={Date.now() + 6 * 60 * 60 * 1000}
    discountLabel={
      settings.globalDiscount
        ? `تخفیف ${settings.globalDiscount}٪ تا`
        : 'تخفیف تا'
    }
  />
)}
```

`ClaimTrustStrip` را بعد از هیرو نگه دار — روی موبایل خودش ۲ ردیف (۳+۲) می‌شود.

## نتیجه موبایل
```
[ هدر ]
[ ۱۲ سفارش | ۴ در حال مشاهده | تخفیف ۲۵٪  ۱۴:۵۸:۰۴ ]  ← یک ردیف
[ هیرو ]
[ بدون عوارض | بدون بازگشت | ضمانت اصالت ]
[     بهترین قیمت | ارسال سراسر کشور    ]  ← دو ردیف
[ محصولات ]
```

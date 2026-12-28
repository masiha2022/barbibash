# راهنمای یکپارچه‌سازی فاز ۱

## ۱. اضافه کردن کامپوننت‌های جدید در App.tsx

```tsx
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { ScrollToTop } from './components/ScrollToTop';
import { RecentViewsBar } from './components/RecentViewsBar';
import { TrustBadges } from './components/TrustBadges';

// داخل return اصلی (نزدیک به انتهای JSX):
<>
  {/* ... محتوای فعلی ... */}
  
  <RecentViewsBar 
    products={products} 
    onSelect={(id) => openProduct(id)} 
  />
  
  <ScrollToTop />
  
  <FloatingWhatsApp 
    phone={settings.whatsappNumber.replace(/\D/g, '')} // فقط عدد
    defaultMessage="سلام، از سایت باربی باش پیام می‌دم. می‌خوام مشاوره بگیرم."
  />
</>
```

## ۲. ثبت بازدید محصول

در `ProductDetailModal.tsx` وقتی محصول باز می‌شود:

```tsx
import { recordProductView } from './RecentViewsBar';

useEffect(() => {
  if (product) {
    recordProductView({
      id: product.id,
      name: product.name,
      imageUrl: product.imageUrl,
      price: product.price,
    });
  }
}, [product]);
```

## ۳. استفاده از LowStockBadge

در کارت محصول و صفحه جزئیات:

```tsx
import { LowStockBadge } from './LowStockBadge';

<LowStockBadge stock={product.stock} />
```

## ۴. ردیابی رویدادها

```tsx
import { trackEvent, Events } from '../utils/tracking';

// هنگام افزودن به سبد
trackEvent(Events.ADD_TO_CART, {
  item_id: product.id,
  item_name: product.name,
  value: product.price,
});

// هنگام کلیک واتساپ در سبد
trackEvent(Events.GENERATE_LEAD, {
  method: 'cart_whatsapp',
  value: cartTotal,
});
```

## ۵. Schema

در صفحه محصول:

```tsx
import { productSchema, faqSchema, injectJsonLd } from '../utils/schema';

useEffect(() => {
  if (product) {
    injectJsonLd(productSchema(product));
    if (product.faqs) injectJsonLd(faqSchema(product.faqs));
  }
}, [product]);
```

## ۶. TrustBadges

جایگزین یا مکمل بخش AuthenticitySection:

```tsx
<TrustBadges />
// یا نسخه فشرده:
<TrustBadges compact />
```

## نکات مهم
- شماره واتساپ را از `settings.whatsappNumber` بخوانید و فقط رقم‌ها را نگه دارید.
- بعد از اعمال تغییرات حتماً `npm run build` و تست روی موبایل انجام دهید.
- رویداد generate_lead را در GA4 به عنوان Conversion تعریف کنید.

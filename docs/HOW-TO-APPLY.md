# راهنمای اعمال اصلاح دکمه شناور واتساپ

## مرحله ۱: جایگزینی کامپوننت

فایل زیر را از این زیپ کپی کنید:

`src/components/FloatingWhatsApp.tsx` → جای فایل فعلی در پروژه

## مرحله ۲: تغییرات در App.tsx

### ۲.۱ اضافه کردن import

در بخش importها این خط را اضافه کنید:

```tsx
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
```

### ۲.۲ محاسبه cartTotal

بعد از خط موجود `cartCount` این کد را اضافه کنید:

```tsx
const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

const cartTotal = useMemo(() => {
  return cart.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) return sum;
    const variant = product.variants?.find((v) => v.id === item.variantId);
    const price = variant?.price ?? product.price;
    return sum + price * item.quantity;
  }, 0);
}, [cart, products]);
```

### ۲.۳ جایگزینی دکمه قدیمی

کد قدیمی (چیزی شبیه این) را پیدا کنید:

```tsx
{settings?.whatsappNumber ? (
  <a
    href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}?text=...`}
    ...
  >
    <span>...</span>
  </a>
) : null}
```

و کامل با این جایگزین کنید:

```tsx
{settings?.whatsappNumber ? (
  <FloatingWhatsApp
    phone={settings.whatsappNumber.replace(/\D/g, '')}
    cartCount={cartCount}
    cartTotal={cartTotal}
    brandName="باربی باش"
  />
) : null}
```

## مرحله ۳: بیلد و دیپلوی

```bash
npm run build
npx wrangler deploy
```

## تست

1. سایت را در حالت Incognito باز کنید.
2. یک محصول به سبد اضافه کنید.
3. دکمه شناور باید تعداد سبد را نشان دهد و متن آن به «سفارش (X)» تغییر کند.

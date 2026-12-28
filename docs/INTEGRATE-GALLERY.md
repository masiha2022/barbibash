# ادغام گالری سوایپ + زوم در ProductDetailModal

## ۱. فایل جدید
کپی کن:
```
src/components/ProductImageGallery.tsx
```

## ۲. در ProductDetailModal.tsx

### import
```ts
import { ProductImageGallery } from './ProductImageGallery';
```

### به‌جای بلوک گالری فعلی (حدود خطوط Multi-angle studio gallery)

جایگزین تقریبی ستون تصویر:

```tsx
<div className="bg-[#FFF7FA] dark:bg-[#190E16] p-4 sm:p-6 flex flex-col gap-3 border-b lg:border-b-0 lg:border-l border-[#F1DBE4] dark:border-[#3A2233]">
  <ProductImageGallery
    images={gallery}
    alt={product.name}
    activeIndex={Math.max(0, gallery.findIndex((s) => s === activeImage))}
    onActiveChange={(i) => setActiveImage(gallery[i] || gallery[0])}
    badges={
      productTags.length > 0 ? (
        <>
          {productTags.map((tag) => (
            <span key={tag} className={getTagBadgeClasses(tag)}>
              {tag}
            </span>
          ))}
        </>
      ) : undefined
    }
  />
</div>
```

### نکات
- `gallery` همان آرایه‌ای است که قبلاً از `product.gallery` / `imageUrl` ساخته می‌شود.
- `StudioVessel` برای تصویر اصلی دیگر لازم نیست داخل این ستون (مگر بخواهی تم رنگی را جدا نگه داری).
- نوار چسبان موبایل و دکمه واتساپ را دست نزن.

## ۳. بعد از ادغام
```bash
npm run build
npm run cf:deploy
```

## رفتار کاربر
- سوایپ افقی روی تصویر اصلی → تعویض عکس
- دکمه فلش چپ/راست روی دسکتاپ
- دکمه «بزرگ‌نمایی» یا دابل‌کلیک → لایت‌باکس تمام‌صفحه
- در لایت‌باکس: دو انگشت زوم تا ۴× و جابه‌جایی با یک انگشت

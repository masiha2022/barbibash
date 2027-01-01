# راهنمای اتصال فایل‌های اصلاحی به کد اصلی (برای دیدن تغییر روی سایت)

تا این فایل‌ها در مخزن کپی و دیپلوی نشوند، روی دمو چیزی عوض نمی‌شود.

---

## ۱) StickyAddToCartBar — نوار چسبان موبایل

**فایل:** `src/components/StickyAddToCartBar.tsx` → کپی به همان مسیر در مخزن

**اتصال در** `src/components/ProductDetailModal.tsx`:

### الف) بالای فایل import اضافه کنید:
```tsx
import { StickyAddToCartBar } from './StickyAddToCartBar';
```

### ب) نزدیک انتهای JSX (قبل از بسته‌شدن آخرین `</div>` اصلی کامپوننت)، اضافه کنید:
```tsx
{/* نوار چسبان افزودن — فقط موبایل */}
<StickyAddToCartBar
  productName={product.name}
  price={activePrice}
  compareAtPrice={activeCompare}
  inStock={available}
  formatToman={formatToman}
  onAdd={() => {
    onAddToCart(product.id, selectedVariantId, quantity);
    onNotify('به سبد اضافه شد');
  }}
  visible={true}
/>
```

توجه: در حالت `presentation === 'page'` از قبل `pb-28` دارید؛ برای مودال هم در صورت نیاز padding پایین بدهید تا محتوا زیر نوار نرود.

---

## ۲) MobileFilterSheet — فیلتر موبایل

**فایل:** `src/components/MobileFilterSheet.tsx` → کپی به `src/components/`

در بخشی از `App.tsx` (یا کامپوننت لیست محصولات) که فیلترهای افقی موبایل رندر می‌شود:

```tsx
import { MobileFilterSheet } from './components/MobileFilterSheet';

// ...
<div className="sm:hidden mb-3">
  <MobileFilterSheet
    categories={[
      { id: 'all', label: 'همه' },
      { id: 'slim', label: 'لاغری' },
      { id: 'fatburn', label: 'چربی‌سوز' },
      // ... بقیه از categories واقعی
    ]}
    priceBuckets={[
      { id: 'all', label: 'همه' },
      { id: '1.5', label: 'تا ۱.۵ میلیون' },
      { id: '2.5', label: 'تا ۲.۵ میلیون' },
      { id: '3.5', label: 'تا ۳.۵ میلیون' },
    ]}
    selectedCategory={selectedCategory}
    selectedPrice={selectedPriceBucket}
    onlyInStock={onlyInStock}
    onCategoryChange={setSelectedCategory}
    onPriceChange={setSelectedPriceBucket}
    onOnlyInStockChange={setOnlyInStock}
    onReset={() => {
      setSelectedCategory('all');
      setSelectedPriceBucket('all');
      setOnlyInStock(false);
    }}
    resultCount={filteredProducts.length}
  />
</div>
```

فیلتر افقی فعلی را با `hidden sm:flex` فقط برای دسکتاپ نگه دارید.

---

## ۳) FreeShippingProgress.enhanced

در `CartDrawer.tsx` نزدیک خلاصه قیمت:

```tsx
import { FreeShippingProgressEnhanced } from './FreeShippingProgress.enhanced';

// داخل step === 'bag' وقتی resolvedItems.length > 0:
<FreeShippingProgressEnhanced
  currentTotal={afterDiscount}
  threshold={settings.freeShippingThreshold}
  formatToman={formatToman}
/>
```

---

## ۴) Analytics (فاز ۲)

در ProductDetailModal جایی که `api.trackEvent('view', product.id)` است:

```tsx
import { trackViewItem, trackAddToCart } from '../utils/analytics';

// در useEffect وقتی product عوض می‌شود:
trackViewItem({
  id: product.id,
  name: product.name,
  price: product.price,
  category: product.category,
});

// در onAddToCart:
trackAddToCart({
  id: product.id,
  name: product.name,
  price: activePrice,
  quantity,
});
```

برای واتساپ از `trackGenerateLead` استفاده کنید.

---

## ۵) دیپلوی

```bash
git checkout -b upgrade/visible-ui
# کپی فایل‌ها
npm run lint
npm run build
npm run cf:deploy
```

بعد از دیپلوی، روی موبایل صفحه محصول را باز کنید — نوار پایین باید دیده شود.

---

## چک‌لیست دیدن تغییر

- [ ] StickyAddToCartBar روی موبایل در PDP
- [ ] MobileFilterSheet به‌جای فیلتر افقی شلوغ
- [ ] نوار ارسال رایگان در سبد
- [ ] Lighthouse بهتر بعد از OptimizedImage + sw.js
EOF

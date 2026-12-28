# بهبودهای پیشنهادی پنل ادمین
پوشش پیشنهادات: 61–70

چون AdminPanel.tsx بیش از ۳۰۰۰ خط است، بازنویسی کامل ریسک بالایی دارد.  
به جای آن، این بهبودها را تدریجی اضافه کنید:

## ۱. داشبورد لحظه‌ای (قبلاً وجود دارد — تقویت کنید)
- کارت‌های: سفارش امروز، درآمد تقریبی، موجودی کم، نظرات در انتظار تأیید

## ۲. ویرایش دسته‌ای
- چک‌باکس در لیست محصولات
- دکمه «اعمال دسته‌ای»: تغییر قیمت درصد، تغییر وضعیت انتشار، تغییر دسته‌بندی

## ۳. خروجی CSV
```ts
function exportProductsCsv(products: Product[]) {
  const header = 'id,name,price,stock,category,published\n';
  const rows = products.map(p =>
    `${p.id},"${p.name}",${p.price},${p.stock},${p.category},${p.published}`
  ).join('\n');
  const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `products-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
}
```

## ۴. لاگ تغییرات (Audit)
در Worker هر بار که محصول/سفارش تغییر می‌کند یک رکورد در KV با کلید `audit:${timestamp}` ذخیره کنید.

## ۵. اعلان موجودی کم
در bootstrap یا cron ساده، محصولاتی که stock <= threshold دارند را لیست کنید و در داشبورد نشان دهید.

## ۶. پشتیبان‌گیری KV
از داشبورد Cloudflare می‌توانید KV را export کنید. یک دکمه «دانلود backup» که کل store را به صورت JSON برگرداند اضافه کنید.

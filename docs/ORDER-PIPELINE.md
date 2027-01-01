# صف مرحله‌ای سفارش

## آپلود الزامی (هر سه با هم)
- src/components/AdminOrdersPanel.tsx
- src/components/AdminPanel.tsx
- worker/index.ts  (یکسان‌سازی OrderStatus)

## صف‌ها
1. pending → تأیید موجودی
2. confirmed → منتظر فیش
3. payment_review → مبلغ + فیش
4. ready_to_ship → گیرنده + اقلام
5. shipped → مرسوله
6. archive → delivered/cancelled

```bash
npm run build && npx wrangler deploy
```

/**
 * نشان موجودی کم — ایجاد فوریت بدون ایجاد ترس
 */
export function LowStockBadge({ stock }: { stock: number }) {
  if (stock > 8 || stock <= 0) return null;

  const isCritical = stock <= 3;

  return (
    <span
      className={`
        inline-flex items-center gap-1
        text-[11px] font-semibold px-2 py-0.5 rounded-full
        ${isCritical
          ? 'bg-red-50 text-red-600 border border-red-200'
          : 'bg-amber-50 text-amber-700 border border-amber-200'}
      `}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${isCritical ? 'bg-red-500 animate-pulse' : 'bg-amber-500'}`} />
      فقط {stock} عدد باقی‌مانده
    </span>
  );
}

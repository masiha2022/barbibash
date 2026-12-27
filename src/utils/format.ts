const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => persianDigits[Number(d)]);
}

export function formatToman(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('en-US').format(safe);
  return `${toPersianDigits(formatted)} تومان`;
}

export function formatNumberFa(num: number): string {
  const safe = Number.isFinite(num) ? num : 0;
  return toPersianDigits(new Intl.NumberFormat('en-US').format(safe));
}

export function calcDiscountPercent(price: number, compareAtPrice?: number): number | null {
  if (!compareAtPrice || compareAtPrice <= price || compareAtPrice <= 0) {
    return null;
  }
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function formatDateFa(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function safeExternalText(value: string): string {
  return value.trim();
}

export const PRODUCT_TAGS = ['پرفروش', 'محبوب', 'تخفیف ویژه', 'جدید', 'چربی‌سوز'] as const;

export function getProductTags(product: { tag?: string; tags?: string[] }): string[] {
  const set = new Set<string>();
  if (Array.isArray(product.tags)) {
    product.tags.forEach((t) => {
      const clean = String(t || '').trim();
      if (clean) set.add(clean);
    });
  }
  if (product.tag && product.tag.trim()) {
    set.add(product.tag.trim());
  }
  return Array.from(set);
}

export function getTagBadgeClasses(tag: string): string {
  switch (tag.trim()) {
    case 'پرفروش':
      return 'bg-gradient-to-l from-[#C62872] to-[#F04E98] text-white shadow-sm shadow-[#C62872]/35 tag-shimmer';
    case 'تخفیف ویژه':
    case 'تخفیف':
      return 'bg-gradient-to-l from-[#D91B5C] to-[#FF6B93] text-white shadow-sm shadow-[#D91B5C]/40 tag-shimmer';
    case 'محبوب':
      return 'bg-gradient-to-l from-[#7C3AED] to-[#C061CB] text-white shadow-sm shadow-[#7C3AED]/30';
    case 'جدید':
      return 'bg-gradient-to-l from-[#D88FA8] to-[#F2C3AC] text-[#2A0E1B] shadow-sm shadow-[#D88FA8]/35';
    case 'چربی‌سوز':
      return 'bg-gradient-to-l from-[#831843] to-[#C02670] text-white shadow-sm shadow-[#831843]/30';
    default:
      return 'bg-gradient-to-l from-[#5B2A48] to-[#8C426B] text-white shadow-sm';
  }
}


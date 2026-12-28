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

/** کلاس پایه برچسب فانتزی و درشت‌تر */
export const TAG_BADGE_BASE =
  'inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[12px] sm:text-[13px] font-extrabold tracking-wide ring-1 ring-white/25 backdrop-blur-[2px] tag-fancy';

export function getTagBadgeClasses(tag: string): string {
  const base = TAG_BADGE_BASE;
  switch (tag.trim()) {
    case 'پرفروش':
      return `${base} bg-gradient-to-l from-[#9D174D] via-[#C62872] to-[#F472B6] text-white shadow-md shadow-[#C62872]/45`;
    case 'تخفیف ویژه':
    case 'تخفیف':
      return `${base} bg-gradient-to-l from-[#BE123C] via-[#E11D48] to-[#FB7185] text-white shadow-md shadow-[#E11D48]/45`;
    case 'محبوب':
      return `${base} bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#C084FC] text-white shadow-md shadow-[#7C3AED]/40`;
    case 'جدید':
      return `${base} bg-gradient-to-l from-[#F9A8D4] via-[#FBCFE8] to-[#FDE68A] text-[#831843] shadow-md shadow-[#F9A8D4]/50`;
    case 'چربی‌سوز':
      return `${base} bg-gradient-to-l from-[#701A3A] via-[#9F1239] to-[#E11D48] text-white shadow-md shadow-[#9F1239]/40`;
    default:
      return `${base} bg-gradient-to-l from-[#4C1D3D] via-[#6B2D5B] to-[#9D4E87] text-white shadow-md`;
  }
}


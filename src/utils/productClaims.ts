/**
 * استخراج و نمایش ادعاهای فروش از متن محصول
 * سیاست: این عبارات حذف نمی‌شوند؛ در UI برجسته می‌شوند.
 */
export const PRESERVED_CLAIM_PATTERNS: { key: string; label: string; re: RegExp }[] = [
  { key: 'no_side', label: 'بدون عوارض', re: /بدون\s*عوارض|عوارض\s*ندارد|فاقد\s*عوارض/i },
  { key: 'no_regain', label: 'بدون بازگشت وزن', re: /بدون\s*بازگشت|بازگشت\s*وزن|بدون\s*ری‌?باوند/i },
  { key: 'best_price', label: 'تضمین بهترین قیمت', re: /تضمین\s*بهترین\s*قیمت|بهترین\s*قیمت|تضمین\s*قیمت/i },
  { key: 'original', label: 'ضمانت اصالت', re: /ضمانت\s*اصالت|اورجینال|اصل\s*بودن/i },
  { key: 'return', label: 'ضمانت بازگشت', re: /ضمانت\s*بازگشت|مرجوع/i },
  { key: 'fast', label: 'کاهش وزن سریع', re: /کاهش\s*وزن\s*سریع|لاغری\s*سریع|چربی\s*سوز\s*قوی/i },
];

/** وزن‌کاهی با عدد در متن (نظرات / ادعا) — حفظ می‌شود، حذف نمی‌شود */
export const WEIGHT_LOSS_NUMBER_RE =
  /(\d+[\d۰-۹,]*)\s*(کیلو(?:گرم)?|کیلو|kg|سانت)/gi;

export function extractPreservedClaims(text: string): string[] {
  const t = String(text || "");
  const found: string[] = [];
  for (const p of PRESERVED_CLAIM_PATTERNS) {
    if (p.re.test(t)) found.push(p.label);
  }
  return found;
}

export function extractWeightClaims(text: string): string[] {
  const t = String(text || "");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(WEIGHT_LOSS_NUMBER_RE.source, "gi");
  while ((m = re.exec(t)) !== null) {
    out.push(m[0].trim());
  }
  return out.slice(0, 6);
}

/** متن کامل توضیحات را بدون سانسور برمی‌گرداند */
export function fullProductCopy(product: {
  shortDescription?: string;
  description?: string;
  benefits?: string[];
  seoMeta?: string;
}): string {
  return [
    product.shortDescription,
    product.description,
    ...(product.benefits || []),
    product.seoMeta,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * باز کردن واتساپ به‌صورت پایدار روی موبایل و دسکتاپ
 * ریشهٔ باگ: target=_blank / window.open در WebView و بعضی مرورگرهای موبایل
 * تب را می‌بندد یا هیچ کاری نمی‌کند.
 */

export function digitsOnlyPhone(phone: string | undefined | null): string {
  const d = String(phone || '').replace(/\D/g, '');
  return d || '989307167748';
}

export function buildWhatsAppUrl(phone: string | undefined | null, text: string): string {
  const p = digitsOnlyPhone(phone);
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

export function isMobileUserAgent(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
}

/**
 * باز کردن چت واتساپ.
 * موبایل: location.href (intent اپ)
 * دسکتاپ: تب جدید
 */
export function openWhatsApp(phone: string | undefined | null, text: string): void {
  const url = buildWhatsAppUrl(phone, text);
  if (isMobileUserAgent()) {
    window.location.href = url;
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/**
 * برای onClick روی <a href={waUrl}> — روی موبایل preventDefault و هدایت مستقیم
 */
export function handleWhatsAppAnchorClick(
  e: { preventDefault: () => void },
  phone: string | undefined | null,
  text: string
): void {
  if (isMobileUserAgent()) {
    e.preventDefault();
    openWhatsApp(phone, text);
  }
}

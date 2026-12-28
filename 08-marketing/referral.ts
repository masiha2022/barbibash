/**
 * سیستم ارجاع ساده (کد معرف)
 * پوشش پیشنهاد: 71
 * کد در localStorage ذخیره می‌شود و هنگام ثبت سفارش به پیام واتساپ اضافه می‌گردد.
 */

const REF_KEY = 'bb_ref_code';
const REF_PARAM = 'ref';

export function captureReferralFromUrl() {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const code = params.get(REF_PARAM);
  if (code && code.length >= 3 && code.length <= 20) {
    try {
      localStorage.setItem(REF_KEY, code.trim().toUpperCase());
    } catch {
      /* ignore */
    }
  }
}

export function getReferralCode(): string | null {
  try {
    return localStorage.getItem(REF_KEY);
  } catch {
    return null;
  }
}

export function clearReferralCode() {
  try {
    localStorage.removeItem(REF_KEY);
  } catch {
    /* ignore */
  }
}

/** افزودن کد معرف به پیام واتساپ */
export function appendReferralToMessage(message: string): string {
  const code = getReferralCode();
  if (!code) return message;
  return message + `\n\nکد معرف: ${code}`;
}

/** تولید لینک ارجاع برای مشتری */
export function buildReferralLink(baseUrl: string, code: string): string {
  return `${baseUrl}?${REF_PARAM}=${encodeURIComponent(code)}`;
}

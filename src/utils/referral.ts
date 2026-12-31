/** توابع کمکی رفرال */

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** تولید کد رفرال کوتاه و خوانا */
export function generateReferralCode(prefix = 'BB'): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return `${prefix}-${code}`;
}

/** ساخت لینک رفرال */
export function buildReferralLink(baseUrl: string, code: string): string {
  const url = new URL(baseUrl);
  url.searchParams.set('ref', code);
  return url.toString();
}

/** جایگزینی placeholderها در متن پست */
export function renderPromoPost(
  template: string,
  code: string,
  baseUrl: string
): string {
  const link = buildReferralLink(baseUrl, code);
  return template
    .replace(/\{\{link\}\}/g, link)
    .replace(/\{\{code\}\}/g, code)
    .replace(/\{\{url\}\}/g, link);
}

/** خواندن کد رفرال از URL فعلی */
export function getRefFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref') || params.get('referral');
  return ref ? ref.trim().toUpperCase() : null;
}

/** ذخیره موقت کد معرف در localStorage تا زمان ثبت‌نام */
export function savePendingReferral(code: string) {
  try {
    localStorage.setItem('pending_ref', code);
  } catch {}
}

export function getPendingReferral(): string | null {
  try {
    return localStorage.getItem('pending_ref');
  } catch {
    return null;
  }
}

export function clearPendingReferral() {
  try {
    localStorage.removeItem('pending_ref');
  } catch {}
}

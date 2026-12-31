/** توابع کمکی رفرال */

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PENDING_KEY = 'pending_ref';
const USER_KEY = 'barbibash_referral_user';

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
  try {
    const url = new URL(baseUrl);
    url.searchParams.set('ref', code);
    return url.toString();
  } catch {
    const base = baseUrl.replace(/\/$/, '');
    return `${base}/?ref=${encodeURIComponent(code)}`;
  }
}

/** جایگزینی placeholderها در متن پست */
export function renderPromoPost(template: string, code: string, baseUrl: string): string {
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

export function savePendingReferral(code: string) {
  try {
    localStorage.setItem(PENDING_KEY, code.trim().toUpperCase());
  } catch {
    /* ignore */
  }
}

export function getPendingReferral(): string | null {
  try {
    return localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}

export function clearPendingReferral() {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
}

/** App.tsx این را صدا می‌زند */
export function captureReferralFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const ref = getRefFromUrl();
    if (ref) {
      savePendingReferral(ref);
      return ref;
    }
    return getPendingReferral();
  } catch {
    return null;
  }
}

export function saveLocalReferralUser(user: { phone: string; referralCode: string; name?: string }) {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* ignore */
  }
}

export function getLocalReferralUser(): { phone: string; referralCode: string; name?: string } | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

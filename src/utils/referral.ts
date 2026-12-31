/** رفرال + نشست باشگاه مشتریان */

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PENDING_KEY = 'pending_ref';
const SESSION_KEY = 'barbibash_customer_session';
const POPUP_KEY = 'barbibash_club_popup_seen';

export type CustomerSession = {
  phone: string;
  referralCode: string;
  name: string;
  points?: number;
  discountPercent?: number;
};

export function generateReferralCode(prefix = 'BB'): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return `${prefix}-${code}`;
}

export function buildReferralLink(baseUrl: string, code: string): string {
  try {
    const url = new URL(baseUrl);
    url.searchParams.set('ref', code);
    return url.toString();
  } catch {
    return `${baseUrl.replace(/\/$/, '')}/?ref=${encodeURIComponent(code)}`;
  }
}

export function renderPromoPost(template: string, code: string, baseUrl: string): string {
  const link = buildReferralLink(baseUrl, code);
  return template
    .replace(/\{\{link\}\}/g, link)
    .replace(/\{\{code\}\}/g, code)
    .replace(/\{\{url\}\}/g, link);
}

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

export function saveSession(session: CustomerSession) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

export function getSession(): CustomerSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as CustomerSession) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function hasSeenClubPopup(): boolean {
  try {
    return localStorage.getItem(POPUP_KEY) === '1';
  } catch {
    return false;
  }
}

export function markClubPopupSeen() {
  try {
    localStorage.setItem(POPUP_KEY, '1');
  } catch {
    /* ignore */
  }
}

export const saveLocalReferralUser = saveSession;
export const getLocalReferralUser = getSession;

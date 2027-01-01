const PENDING_KEY = 'pending_ref';
const SESSION_KEY = 'barbibash_customer_session';

export const POSTAL_PROFILE_SYNC_EVENT = 'barbibash:postal-profile-sync';

export type CustomerSession = {
  phone: string;
  referralCode: string;
  name: string;
  points?: number;
  discountPercent?: number;
  status?: 'pending' | 'active' | 'blocked';
  /** مشخصات پستی برای سفارش سریع */
  city?: string;
  address?: string;
  postalCode?: string;
  email?: string;
};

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


/** ذخیره/تکمیل مشخصات پستی از سبد خرید — فیلدهای خالی پر می‌شوند؛ در صورت نبود session ساخته می‌شود */
export function upsertPostalFromCheckout(data: {
  name: string;
  phone: string;
  city: string;
  address: string;
  postalCode?: string;
}): CustomerSession | null {
  const phone = String(data.phone || '').trim();
  if (phone.replace(/\D/g, '').length < 10) return null;
  const existing = getSession();
  const next: CustomerSession = {
    phone: (existing?.phone || '').trim() || phone,
    referralCode: existing?.referralCode || '',
    name: (existing?.name || '').trim() || data.name.trim() || 'مشتری',
    points: existing?.points,
    discountPercent: existing?.discountPercent,
    status: existing?.status,
    email: existing?.email,
    city: (existing?.city || '').trim() || data.city.trim(),
    address: (existing?.address || '').trim() || data.address.trim(),
    postalCode: (existing?.postalCode || '').trim() || data.postalCode?.trim() || undefined,
  };
  saveSession(next);
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(POSTAL_PROFILE_SYNC_EVENT, { detail: next })
      );
    }
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(
      'barbibash_postal_profile_v1',
      JSON.stringify({
        name: next.name,
        phone: next.phone,
        city: next.city || '',
        address: next.address || '',
        postalCode: next.postalCode || '',
        updatedAt: new Date().toISOString(),
      })
    );
  } catch { /* ignore */ }
  return next;
}

export function loadPostalProfileFallback(): Partial<CustomerSession> | null {
  try {
    const raw = localStorage.getItem('barbibash_postal_profile_v1');
    if (!raw) return null;
    return JSON.parse(raw) as Partial<CustomerSession>;
  } catch {
    return null;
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

/** تخفیف قابل اعمال روی سفارش (فقط عضو فعال) */
export function getActiveClubDiscountPercent(): number {
  const s = getSession();
  if (!s || s.status === 'blocked' || s.status === 'pending') return 0;
  return Math.max(0, Number(s.discountPercent) || 0);
}

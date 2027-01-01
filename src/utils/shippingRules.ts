/**
 * قوانین ارسال — از StoreSettings خوانده می‌شود
 */

export type ShippingMethodId = 'post' | 'tipax' | 'courier';

export interface ShippingSettingsLike {
  tipaxEnabled?: boolean;
  courierAllowedCities?: string[];
}

export function normalizeCityName(city: string): string {
  return String(city || '')
    .trim()
    .replace(/\u200c/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/أ|إ|آ/g, 'ا')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function isCityAllowedForCourier(city: string, allowed?: string[]): boolean {
  // آرایه خالی یا undefined با طول 0 پس از normalize → همه شهرها
  const list = Array.isArray(allowed) ? allowed.map((c) => normalizeCityName(c)).filter(Boolean) : ['تهران'];
  if (list.length === 0) return true; // کل کشور
  const n = normalizeCityName(city);
  if (!n) return false;
  return list.some((a) => n === a || n.startsWith(a + ' ') || n.startsWith(a + '،') || n.startsWith(a + ','));
}

export interface ShippingValidationResult {
  ok: boolean;
  error?: string;
  method?: ShippingMethodId;
}

export function validateShippingMethod(
  method: string | undefined,
  city: string,
  settings?: ShippingSettingsLike | null
): ShippingValidationResult {
  const tipaxOn = Boolean(settings?.tipaxEnabled);
  const allowed = settings?.courierAllowedCities;
  const m = String(method || 'post').trim() as ShippingMethodId;

  if (m === 'tipax') {
    if (!tipaxOn) {
      return { ok: false, error: 'ارسال با تیپاکس فعلاً غیرفعال است.' };
    }
    return { ok: true, method: 'tipax' };
  }
  if (m === 'courier') {
    if (!isCityAllowedForCourier(city, allowed ?? ['تهران'])) {
      return {
        ok: false,
        error: 'ارسال با پیک برای این شهر فعال نیست.',
      };
    }
    return { ok: true, method: 'courier' };
  }
  if (m === 'post' || !m) {
    return { ok: true, method: 'post' };
  }
  return { ok: false, error: 'روش ارسال نامعتبر است.' };
}

export function getShippingOptions(
  city: string,
  settings?: ShippingSettingsLike | null
): Array<{ id: ShippingMethodId; label: string; enabled: boolean; hint?: string }> {
  const tipaxOn = Boolean(settings?.tipaxEnabled);
  const allowed = settings?.courierAllowedCities ?? ['تهران'];
  const courierOk = isCityAllowedForCourier(city, allowed);
  const opts: Array<{ id: ShippingMethodId; label: string; enabled: boolean; hint?: string }> = [
    { id: 'post', label: 'پست', enabled: true },
  ];
  if (tipaxOn) {
    opts.push({ id: 'tipax', label: 'تیپاکس', enabled: true });
  }
  opts.push({
    id: 'courier',
    label: 'پیک (هزینه در مقصد با گیرنده)',
    enabled: courierOk,
    hint: courierOk ? undefined : 'ارسال با پیک برای این شهر فعال نیست',
  });
  return opts;
}

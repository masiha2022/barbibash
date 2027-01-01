/**
 * قوانین ارسال باربی‌باش
 * - تیپاکس: موقتاً غیرفعال
 * - پیک: فقط شهر تهران
 */

export type ShippingMethodId = 'post' | 'tipax' | 'courier';

/** نرمال‌سازی شهر برای مقایسه (حروف عربی/فارسی، فاصله، نیم‌فاصله) */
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

/** آیا شهر تهران است؟ (تهران، تهران، ... / تهران، پونک و غیره) */
export function isTehranCity(city: string): boolean {
  const n = normalizeCityName(city);
  if (!n) return false;
  // شروع با تهران یا دقیقاً تهران
  if (n === 'tehran' || n === 'teharn') return true;
  if (n === 'تهران') return true;
  if (n.startsWith('تهران ') || n.startsWith('تهران،') || n.startsWith('تهران,')) return true;
  if (n.startsWith('tehran ') || n.startsWith('tehran,')) return true;
  return false;
}

export interface ShippingValidationResult {
  ok: boolean;
  error?: string;
  /** روش نهایی مجاز */
  method?: ShippingMethodId;
}

/**
 * اعتبارسنجی روش ارسال
 * tipax همیشه رد؛ courier فقط تهران؛ post همیشه مجاز
 */
export function validateShippingMethod(
  method: string | undefined,
  city: string
): ShippingValidationResult {
  const m = String(method || 'post').trim() as ShippingMethodId;
  if (m === 'tipax') {
    return {
      ok: false,
      error: 'ارسال با تیپاکس فعلاً غیرفعال است. لطفاً پست یا پیک (فقط تهران) را انتخاب کنید.',
    };
  }
  if (m === 'courier') {
    if (!isTehranCity(city)) {
      return {
        ok: false,
        error: 'ارسال با پیک فقط برای شهر تهران فعال است.',
      };
    }
    return { ok: true, method: 'courier' };
  }
  if (m === 'post' || !m) {
    return { ok: true, method: 'post' };
  }
  return { ok: false, error: 'روش ارسال نامعتبر است.' };
}

export const SHIPPING_OPTIONS: Array<{
  id: ShippingMethodId;
  label: string;
  enabled: (city: string) => boolean;
  hint?: string;
}> = [
  { id: 'post', label: 'پست', enabled: () => true },
  {
    id: 'courier',
    label: 'پیک (هزینه در مقصد با گیرنده)',
    enabled: (city) => isTehranCity(city),
    hint: 'ارسال با پیک فقط برای شهر تهران فعال است',
  },
  // tipax مخفی — در لیست UI نیاید
];

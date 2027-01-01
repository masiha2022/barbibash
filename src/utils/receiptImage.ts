/**
 * فشرده‌سازی و اعتبارسنجی تصویر فیش در کلاینت
 * هدف: جلوگیری از خطای حجم Cloudflare Workers و تجربه آپلود روان
 */

export const RECEIPT_MAX_BYTES = 1_800_000; // ~1.8MB data-url safety under worker 2.5MB
export const RECEIPT_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif';

export function isAllowedReceiptFile(file: File): { ok: true } | { ok: false; error: string } {
  const name = (file.name || '').toLowerCase();
  const type = (file.type || '').toLowerCase();
  const allowedExt = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'];
  const allowedType = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/jpg'];
  const byExt = allowedExt.some((e) => name.endsWith(e));
  const byType = !type || allowedType.includes(type) || type.startsWith('image/');
  if (!byExt && !byType) {
    return { ok: false, error: 'فقط فایل تصویری (JPG، PNG، WEBP یا HEIC) مجاز است.' };
  }
  // فایل خام خیلی بزرگ قبل از فشرده‌سازی
  if (file.size > 12 * 1024 * 1024) {
    return { ok: false, error: 'حجم فایل بیش از ۱۲ مگابایت است. لطفاً عکس کوچک‌تری انتخاب کنید.' };
  }
  return { ok: true };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('خواندن تصویر ناموفق بود. فرمت ممکن است پشتیبانی نشود.'));
    };
    img.src = url;
  });
}

/**
 * فشرده‌سازی تدریجی تا زیر سقف حجم data-URL
 */
export async function compressReceiptToDataUrl(
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  onProgress?.(5);
  // HEIC را بدون canvas نمی‌توان reliably فشرده‌سازی کرد — به‌صورت data-url خام (با سقف)
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  const isHeic = type.includes('heic') || type.includes('heif') || name.endsWith('.heic') || name.endsWith('.heif');

  if (isHeic) {
    onProgress?.(40);
    const dataUrl = await readFileAsDataUrl(file);
    onProgress?.(90);
    if (dataUrl.length > RECEIPT_MAX_BYTES) {
      throw new Error('تصویر HEIC خیلی بزرگ است. آن را به JPG تبدیل کنید یا عکس کوچک‌تری بگیرید.');
    }
    onProgress?.(100);
    return dataUrl;
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageFromFile(file);
  } catch {
    // fallback: raw data url
    const dataUrl = await readFileAsDataUrl(file);
    if (!dataUrl.startsWith('data:image/')) {
      throw new Error('فایل انتخاب‌شده تصویر معتبر نیست.');
    }
    if (dataUrl.length > RECEIPT_MAX_BYTES) {
      throw new Error('حجم تصویر پس از خواندن بیش از حد مجاز است.');
    }
    onProgress?.(100);
    return dataUrl;
  }

  onProgress?.(25);
  const maxSide = 1600;
  let { width, height } = img;
  if (width > maxSide || height > maxSide) {
    const scale = maxSide / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('مرورگر از فشرده‌سازی تصویر پشتیبانی نمی‌کند.');
  ctx.drawImage(img, 0, 0, width, height);
  onProgress?.(50);

  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  // کاهش تدریجی کیفیت / ابعاد
  let guard = 0;
  while (dataUrl.length > RECEIPT_MAX_BYTES && guard < 8) {
    guard += 1;
    if (quality > 0.45) {
      quality -= 0.12;
    } else {
      width = Math.round(width * 0.85);
      height = Math.round(height * 0.85);
      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(img, 0, 0, width, height);
      quality = 0.7;
    }
    dataUrl = canvas.toDataURL('image/jpeg', quality);
    onProgress?.(50 + guard * 5);
  }

  if (dataUrl.length > RECEIPT_MAX_BYTES) {
    throw new Error('نتوانستیم تصویر را به‌اندازه مجاز فشرده کنیم. عکس واضح‌تر و کوچک‌تری بگیرید.');
  }
  onProgress?.(100);
  return dataUrl;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق'));
    reader.readAsDataURL(file);
  });
}

export async function uploadOrderReceipt(params: {
  orderId: string;
  phone: string;
  dataUrl: string;
  slot?: number;
}): Promise<{ success: true; order: unknown } | { success: false; error: string }> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(params.orderId)}/receipt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: String(params.phone || '').replace(/\D/g, ''),
        receiptDataUrl: params.dataUrl,
        slot: typeof params.slot === 'number' ? params.slot : 0,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error || data.success === false) {
      return { success: false, error: String(data.error || 'آپلود فیش ناموفق بود') };
    }
    return { success: true, order: data.order };
  } catch {
    return { success: false, error: 'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.' };
  }
}

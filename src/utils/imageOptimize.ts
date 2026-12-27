/** Client-side image compression, optional watermark, audit helpers */

export const IMAGE_SPECS = {
  productMain: {
    label: 'تصویر اصلی محصول',
    maxWidth: 800,
    maxHeight: 800,
    quality: 0.82,
    hint: 'مربع یا نزدیک مربع، پس‌زمینه روشن، حداقل ضلع ۸۰۰px قبل از فشرده‌سازی',
  },
  productGallery: {
    label: 'گالری محصول',
    maxWidth: 1000,
    maxHeight: 1000,
    quality: 0.8,
    hint: 'حداکثر ضلع ۱۰۰۰px؛ ترجیحاً WebP',
  },
  articleCover: {
    label: 'کاور مقاله',
    maxWidth: 1200,
    maxHeight: 675,
    quality: 0.8,
    hint: 'نسبت ۱۶:۹، عرض حدود ۱۲۰۰px',
  },
} as const;

export type ImageSpecKey = keyof typeof IMAGE_SPECS;

export interface OptimizeResult {
  dataUrl: string;
  width: number;
  height: number;
  bytesBefore: number;
  bytesAfter: number;
  previewBefore?: string;
}

export async function fileToOptimizedDataUrl(
  file: File,
  specKey: ImageSpecKey = 'productMain',
  options?: { watermark?: boolean; watermarkText?: string; keepPreviewBefore?: boolean }
): Promise<OptimizeResult> {
  const spec = IMAGE_SPECS[specKey];
  const bytesBefore = file.size;
  const bitmap = await createImageBitmap(file);
  const { width: srcW, height: srcH } = bitmap;
  const scale = Math.min(1, spec.maxWidth / srcW, spec.maxHeight / srcH);
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  let previewBefore: string | undefined;
  if (options?.keepPreviewBefore) {
    const c0 = document.createElement('canvas');
    const pw = Math.min(240, srcW);
    const ph = Math.round((srcH * pw) / srcW);
    c0.width = pw;
    c0.height = ph;
    const x0 = c0.getContext('2d');
    if (x0) {
      x0.drawImage(bitmap, 0, 0, pw, ph);
      previewBefore = c0.toDataURL('image/jpeg', 0.6);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('امکان پردازش تصویر در مرورگر نبود.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  if (options?.watermark) {
    const text = options.watermarkText || 'باربی باش';
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#2A1320';
    ctx.font = `600 ${Math.max(12, Math.round(width * 0.04))}px Vazirmatn, Tahoma, sans-serif`;
    ctx.textAlign = 'left';
    ctx.translate(width * 0.06, height * 0.92);
    ctx.rotate(-0.12);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL('image/webp', spec.quality);
  const bytesAfter = Math.round((dataUrl.length * 3) / 4);
  return { dataUrl, width, height, bytesBefore, bytesAfter, previewBefore };
}

export function assessProductImage(product: {
  name: string;
  imageUrl?: string;
  gallery?: string[];
}): { level: 'ok' | 'warn' | 'bad'; reasons: string[] } {
  const reasons: string[] = [];
  const url = (product.imageUrl || '').trim();
  const gallery = Array.isArray(product.gallery) ? product.gallery.filter(Boolean) : [];

  if (!url && gallery.length === 0) {
    return { level: 'bad', reasons: ['بدون تصویر اصلی و گالری'] };
  }
  if (!url) reasons.push('بدون imageUrl (فقط گالری)');
  if (url.startsWith('data:')) reasons.push('تصویر data-URL توکار (حجم بالا / کش ضعیف)');
  if (gallery.length === 0) reasons.push('گالری خالی');
  if (gallery.length === 1 && url && gallery[0] === url) reasons.push('فقط یک تصویر');
  const looksReal =
    /\/uploads\//.test(url) ||
    /\/images\/products\//.test(url) ||
    /^https?:\/\//.test(url);
  if (url && !looksReal && !url.startsWith('data:')) {
    reasons.push('مسیر تصویر نامتعارف');
  }

  if (reasons.some((r) => r.includes('بدون تصویر'))) return { level: 'bad', reasons };
  if (reasons.length) return { level: 'warn', reasons };
  return { level: 'ok', reasons: [] };
}

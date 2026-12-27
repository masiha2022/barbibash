/** Client-side image compression for faster site loads */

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

export async function fileToOptimizedDataUrl(
  file: File,
  specKey: ImageSpecKey = 'productMain'
): Promise<{ dataUrl: string; width: number; height: number; bytesBefore: number; bytesAfter: number }> {
  const spec = IMAGE_SPECS[specKey];
  const bytesBefore = file.size;
  const bitmap = await createImageBitmap(file);
  const { width: srcW, height: srcH } = bitmap;
  const scale = Math.min(1, spec.maxWidth / srcW, spec.maxHeight / srcH);
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('امکان پردازش تصویر در مرورگر نبود.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL('image/webp', spec.quality);
  const bytesAfter = Math.round((dataUrl.length * 3) / 4);
  return { dataUrl, width, height, bytesBefore, bytesAfter };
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
  // heuristic: vessel placeholder often when no real photo path under /images/products or /uploads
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

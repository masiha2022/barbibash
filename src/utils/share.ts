/**
 * اشتراک‌گذاری لینک محصول / مقاله
 * Step 1 · Web Share API + fallback کپی
 */
import { productPath } from './routes';

export function buildProductShareUrl(productId: string, origin?: string): string {
  const base =
    origin ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://barbibash.bashbarbi10.workers.dev');
  return `${base.replace(/\/+$/, '')}${productPath(productId)}`;
}

export async function shareProductLink(opts: {
  id: string;
  name: string;
  text?: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  const url = buildProductShareUrl(opts.id);
  const title = opts.name;
  const text = opts.text || `${opts.name} — باربی باش`;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text, url });
      return 'shared';
    }
  } catch (err) {
    // کاربر لغو کرده
    if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'AbortError') {
      return 'failed';
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return 'copied';
    }
  } catch {
    /* fall through */
  }

  return 'failed';
}

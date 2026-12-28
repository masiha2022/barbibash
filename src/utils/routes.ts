/**
 * مسیرهای تمیز صفحه مستقل محصول / مقاله / مجله
 * داده همچنان از API/KV می‌آید — افزودن و حذف محصول و مقاله از پنل ادمین بدون تغییر کد.
 */

export type AppRoute =
  | { name: 'home' }
  | { name: 'admin' }
  | { name: 'journal' }
  | { name: 'product'; id: string }
  | { name: 'article'; id: string };

export function productPath(id: string): string {
  return `/product/${encodeURIComponent(id)}`;
}

export function articlePath(id: string): string {
  return `/article/${encodeURIComponent(id)}`;
}

export function journalPath(): string {
  return '/journal';
}

export function homePath(): string {
  return '/';
}

/** پارس pathname فعلی (بدون query) */
export function parsePathname(pathname: string): AppRoute {
  const path = (pathname || '/').replace(/\/+$/, '') || '/';

  if (path === '/admin') return { name: 'admin' };
  if (path === '/journal') return { name: 'journal' };

  const productMatch = path.match(/^\/product\/([^/]+)$/);
  if (productMatch) {
    return { name: 'product', id: decodeURIComponent(productMatch[1]) };
  }

  const articleMatch = path.match(/^\/article\/([^/]+)$/);
  if (articleMatch) {
    return { name: 'article', id: decodeURIComponent(articleMatch[1]) };
  }

  return { name: 'home' };
}

/**
 * اگر لینک قدیمی ?product= یا ?article= باشد، به مسیر تمیز ریدایرکت می‌کند.
 * true = ریدایرکت انجام شد.
 */
export function redirectLegacyQueryToPath(): boolean {
  if (typeof window === 'undefined') return false;
  const url = new URL(window.location.href);
  const productId = url.searchParams.get('product');
  const articleId = url.searchParams.get('article');

  if (productId) {
    window.history.replaceState({}, '', productPath(productId));
    return true;
  }
  if (articleId) {
    window.history.replaceState({}, '', articlePath(articleId));
    return true;
  }
  return false;
}

export function navigateTo(path: string, replace = false): void {
  if (typeof window === 'undefined') return;
  if (replace) {
    window.history.replaceState({}, '', path);
  } else {
    window.history.pushState({}, '', path);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

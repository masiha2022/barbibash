/**
 * ابزارهای Accessibility – فاز ۴ (WCAG 2.2)
 * مسیر هدف: src/utils/a11y.ts  (فایل جدید)
 *
 * پوشش:
 * - Focus trap برای مودال و Drawer
 * - مدیریت Escape
 * - prefers-reduced-motion
 * - اعلام به screen reader (live region)
 */

/** آیا کاربر prefers-reduced-motion دارد؟ */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** ایجاد/به‌روزرسانی live region برای screen reader */
export function announce(message: string, politeness: 'polite' | 'assertive' = 'polite') {
  if (typeof document === 'undefined') return;
  let region = document.getElementById('barbibash-live-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'barbibash-live-region';
    region.setAttribute('aria-live', politeness);
    region.setAttribute('aria-atomic', 'true');
    region.className = 'sr-only';
    region.style.cssText =
      'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);border:0;';
    document.body.appendChild(region);
  }
  region.setAttribute('aria-live', politeness);
  region.textContent = '';
  // تأخیر کوتاه برای اطمینان از اعلام مجدد
  requestAnimationFrame(() => {
    region!.textContent = message;
  });
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Focus trap ساده برای مودال / Drawer
 * خروجی: تابع cleanup
 */
export function trapFocus(container: HTMLElement): () => void {
  const focusable = () =>
    Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => !el.hasAttribute('disabled') && el.offsetParent !== null
    );

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const items = focusable();
    if (items.length === 0) return;

    const first = items[0];
    const last = items[items.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  container.addEventListener('keydown', handleKeyDown);

  // فوکوس اولیه
  const items = focusable();
  if (items.length) items[0].focus();

  return () => {
    container.removeEventListener('keydown', handleKeyDown);
  };
}

/**
 * بستن با Escape
 * خروجی: تابع cleanup
 */
export function onEscape(handler: () => void): () => void {
  const listener = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      handler();
    }
  };
  document.addEventListener('keydown', listener);
  return () => document.removeEventListener('keydown', listener);
}

/** کلاس کمکی برای مخفی کردن بصری ولی خوانا برای screen reader */
export const SR_ONLY_CLASS =
  'absolute w-px h-px p-0 -m-px overflow-hidden whitespace-nowrap border-0';
  // معادل Tailwind: sr-only

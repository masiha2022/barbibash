import { ChevronLeft } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
  href?: string;
  current?: boolean;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * RTL breadcrumb — last item is current page (no link).
 * Uses ChevronLeft as separator in RTL reading order.
 */
export function Breadcrumb({ items, className = '' }: BreadcrumbProps) {
  if (!items.length) return null;
  return (
    <nav aria-label="مسیر صفحه" className={`flex flex-wrap items-center gap-1 text-[11px] sm:text-xs ${className}`}>
      <ol className="flex flex-wrap items-center gap-1 min-w-0">
        {items.map((item, i) => {
          const isLast = i === items.length - 1 || item.current;
          return (
            <li key={`${item.label}-${i}`} className="inline-flex items-center gap-1 min-w-0">
              {i > 0 && (
                <ChevronLeft className="w-3 h-3 text-[var(--color-ink-subtle)] shrink-0 opacity-70" aria-hidden />
              )}
              {isLast || (!item.onClick && !item.href) ? (
                <span
                  className="font-semibold text-[var(--color-ink)] truncate max-w-[12rem] sm:max-w-[20rem]"
                  aria-current="page"
                >
                  {item.label}
                </span>
              ) : item.onClick ? (
                <button
                  type="button"
                  onClick={item.onClick}
                  className="text-[var(--color-ink-muted)] hover:text-[var(--color-berry)] transition-colors truncate max-w-[10rem] sm:max-w-[16rem] cursor-pointer"
                >
                  {item.label}
                </button>
              ) : (
                <a
                  href={item.href || '#'}
                  className="text-[var(--color-ink-muted)] hover:text-[var(--color-berry)] transition-colors truncate max-w-[10rem] sm:max-w-[16rem]"
                >
                  {item.label}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default Breadcrumb;

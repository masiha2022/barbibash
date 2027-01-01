/**
 * هدر ویترین — منو، حساب، سبد، تم
 */
import { memo } from 'react';
import { Menu, Moon, Search, ShoppingBag, Sun, User, X } from 'lucide-react';
import { toPersianDigits } from '../../utils/format';
import type { CustomerSession } from '../../utils/referral';

export interface StorefrontHeaderProps {
  brandName: string;
  view: 'store' | 'admin';
  cartCount: number;
  customerSession: CustomerSession | null;
  orderBadge: number;
  darkMode: boolean;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onToggleDarkMode: () => void;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  onGoHome: () => void;
  onExitAdmin?: () => void;
  children?: React.ReactNode;
}

function StorefrontHeaderInner({
  brandName,
  view,
  cartCount,
  customerSession,
  orderBadge,
  darkMode,
  mobileMenuOpen,
  onToggleMobileMenu,
  onToggleDarkMode,
  onOpenCart,
  onOpenAccount,
  onGoHome,
  onExitAdmin,
  children,
}: StorefrontHeaderProps) {
  return (
    <header
      role="banner"
      className="sticky top-0 z-40 bg-[var(--color-canvas)]/95 backdrop-blur-sm border-b border-[var(--color-line)] no-print"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-14 sm:h-16">
          <div className="flex items-center gap-2 min-w-0">
            {view === 'store' && (
              <button
                type="button"
                className="lg:hidden p-2 rounded-lg border border-[var(--color-line)] cursor-pointer"
                aria-label={mobileMenuOpen ? 'بستن منو' : 'باز کردن منو'}
                onClick={onToggleMobileMenu}
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={onGoHome}
              className="text-sm sm:text-base font-bold text-[var(--color-ink)] truncate cursor-pointer"
            >
              {brandName}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {view === 'admin' && onExitAdmin && (
              <button
                type="button"
                onClick={onExitAdmin}
                className="hidden sm:inline-flex text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-[var(--color-line)] cursor-pointer"
              >
                بازگشت به فروشگاه
              </button>
            )}

            <button
              type="button"
              onClick={onToggleDarkMode}
              className="p-2 rounded-lg border border-[var(--color-line)] cursor-pointer"
              aria-label={darkMode ? 'حالت روشن' : 'حالت تاریک'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              className="relative p-2 rounded-lg border border-[var(--color-line)] cursor-pointer"
              aria-label="حساب من"
            >
              <User className="w-4 h-4" />
              {(orderBadge > 0 || customerSession) && (
                <span className="absolute -top-1 -left-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--color-berry)] text-white text-[9px] font-bold flex items-center justify-center">
                  {orderBadge > 0 ? toPersianDigits(orderBadge) : '•'}
                </span>
              )}
            </button>

            {view === 'store' && (
              <button
                type="button"
                onClick={onOpenCart}
                className="relative p-2 rounded-lg bg-[var(--color-berry)] text-white cursor-pointer"
                aria-label="سبد خرید"
              >
                <ShoppingBag className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--color-ink)] text-white text-[10px] font-bold flex items-center justify-center">
                    {toPersianDigits(cartCount)}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}

export const StorefrontHeader = memo(StorefrontHeaderInner);

/**
 * صفحه حساب من — لی‌اوت شبیه پنل ادمین + خروج
 * مسیر: /account
 */
import { FormEvent, useCallback, useEffect, useState, useMemo } from 'react';
import {
  ArrowRight,
  Copy,
  LogOut,
  Share2,
  User,
  Gift,
  Users,
  Percent,
  LayoutDashboard,
  RefreshCw,
  MessageCircle,
} from 'lucide-react';
import {
  buildReferralLink,
  clearPendingReferral,
  clearSession,
  getPendingReferral,
  getRefFromUrl,
  getSession,
  loadPostalProfileFallback,
  POSTAL_PROFILE_SYNC_EVENT,
  savePendingReferral,
  saveSession,
  type CustomerSession,
} from '../utils/referral';
import type { ReferralUser } from '../types-referral';
import { toPersianDigits, formatDateFa, formatToman } from '../utils/format';
import { ORDER_PIPELINE, STATUS_LABEL, canCustomerDelete, canCustomerEdit, canCustomerUploadReceipt, customerNextAction, pipelineIndex, receiptDaysLeft, receiptUrls, getOrderActionMeta, sortOrdersByActionPriority, countOrdersNeedingAction } from '../utils/orderFlow';
import { OrderStepper } from './OrderStepper';
import { OrderChat } from './OrderChat';
import type { OrderMessage, Order } from '../types';
import { ActiveOrderCallout } from './ActiveOrderCallout';
import { CustomerInbox } from './CustomerInbox';
import { buildOrderWhatsAppText, whatsAppUrl } from '../utils/orderFlow';
import { compressReceiptToDataUrl, isAllowedReceiptFile, RECEIPT_ACCEPT, uploadOrderReceipt } from '../utils/receiptImage';
import { getShippingOptions, validateShippingMethod } from '../utils/shippingRules';

interface Props {
  onBack: () => void;
  onSessionChange?: (s: CustomerSession | null) => void;
}

type Tab = 'dashboard' | 'share' | 'team' | 'profile' | 'orders' | 'inbox' | 'auth';

export function AccountPage({ onBack, onSessionChange }: Props) {
  const [session, setSession] = useState<CustomerSession | null>(() => getSession());
  const [tab, setTab] = useState<Tab>(() => (getSession() ? 'dashboard' : 'auth'));
  const [user, setUser] = useState<ReferralUser | null>(null);
  const [promo, setPromo] = useState('');
  const [downline, setDownline] = useState<Array<{ name: string; phone: string; status: string }>>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const activeOrder = useMemo(() => {
    if (!orders.length) return null;
    const needAction = orders.find((o) => {
      try {
        return getOrderActionMeta(o).actionOwner === 'customer';
      } catch {
        return false;
      }
    });
    if (needAction) return needAction;
    return (
      orders.find((o) =>
        ['pending', 'confirmed', 'awaiting_payment', 'payment_review', 'ready_to_ship', 'shipped'].includes(o.status)
      ) || null
    );
  }, [orders]);
  const [inboxUnread, setInboxUnread] = useState(0);
  const [supportWa, setSupportWa] = useState('');
  const [payCard, setPayCard] = useState({ number: '', holder: '' });
  const [shipSettings, setShipSettings] = useState<{ tipaxEnabled?: boolean; courierAllowedCities?: string[] }>({
    tipaxEnabled: false,
    courierAllowedCities: ['تهران'],
  });
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    if (!session?.phone) {
      setOrders([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const digits = String(session.phone).replace(/\D/g, '');
        const [ordRes, bootRes] = await Promise.all([
          fetch(`/api/orders/mine?phone=${encodeURIComponent(digits)}`),
          fetch('/api/bootstrap').catch(() => null),
        ]);
        const ordData = await ordRes.json();
        if (!cancelled && ordData.success && Array.isArray(ordData.orders)) {
          const list = ordData.orders as Order[];
          setOrders(list);
          const actionN = list.filter((o) => {
            try {
              return getOrderActionMeta(o).actionOwner === 'customer';
            } catch {
              return false;
            }
          }).length;
          // badge = actions + will add inbox separately
          try {
            localStorage.setItem('barbibash_order_badge_v1', String(actionN + inboxUnread));
            window.dispatchEvent(
              new CustomEvent('barbibash-order-badge', { detail: { count: actionN + inboxUnread } })
            );
          } catch { /* */ }
        }
        if (bootRes && bootRes.ok) {
          const boot = await bootRes.json();
          const s = boot.settings || boot;
          if (!cancelled && s) {
            setSupportWa(String(s.whatsappNumber || s.supportPhone || ''));
            setPayCard({
              number: String(s.paymentCardNumber || ''),
              holder: String(s.paymentCardHolder || ''),
            });
            if (boot.settings) {
              setShipSettings({
                tipaxEnabled: Boolean(boot.settings.tipaxEnabled),
                courierAllowedCities: Array.isArray(boot.settings.courierAllowedCities)
                  ? boot.settings.courierAllowedCities
                  : ['تهران'],
              });
            }
          }
        }
      } catch { /* */ }
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.phone, inboxUnread, tab]);

  const [copied, setCopied] = useState(false);

  const syncSession = useCallback(
    (s: CustomerSession | null) => {
      setSession(s);
      onSessionChange?.(s);
    },
    [onSessionChange]
  );

  const logout = () => {
    clearSession();
    syncSession(null);
    setUser(null);
    setPromo('');
    setDownline([]);
    setTab('auth');
  };

  const loadMe = useCallback(async (phone: string) => {
    try {
      const res = await fetch(`/api/referral/me?phone=${encodeURIComponent(phone)}`);
      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
        setPromo(data.promoPost || '');
        setDownline(data.downline || []);
        const s: CustomerSession = {
          phone: data.user.phone,
          referralCode: data.user.referralCode,
          name: data.user.name,
          points: data.user.points,
          discountPercent: data.user.discountPercent,
          status: data.user.status,
        };
        saveSession(s);
        syncSession(s);
      }
    } catch {
      /* ignore */
    }
  }, [syncSession]);

  useEffect(() => {
    if (session?.phone) void loadMe(session.phone);
  }, [session?.phone, loadMe]);

  useEffect(() => {
    const onPostalSync = (ev: Event) => {
      const detail = (ev as CustomEvent<CustomerSession>).detail;
      if (!detail?.phone) return;
      const current = getSession();
      const next = { ...(current || detail), ...detail } as CustomerSession;
      saveSession(next);
      setSession(next);
      onSessionChange?.(next);
    };
    window.addEventListener(POSTAL_PROFILE_SYNC_EVENT, onPostalSync);
    return () => window.removeEventListener(POSTAL_PROFILE_SYNC_EVENT, onPostalSync);
  }, [onSessionChange]);


  const code = user?.referralCode || session?.referralCode || '';
  const link = typeof window !== 'undefined' && code ? buildReferralLink(window.location.origin, code) : '';
  const maxPct = 30;
  const disc = user?.discountPercent ?? session?.discountPercent ?? 0;
  const progress = Math.min(100, (disc / maxPct) * 100);
  const statusLabel =
    user?.status === 'pending' || session?.status === 'pending'
      ? 'در انتظار تأیید'
      : user?.status === 'blocked'
        ? 'مسدود'
        : session
          ? 'فعال'
          : '—';

  return (
    <div className="min-h-[70vh] bg-[var(--color-surface-muted)] dark:bg-[var(--color-canvas)]" dir="rtl">
      {/* نوار بالا شبیه ادمین */}
      <header className="border-b border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-lg border border-[var(--color-line)] hover:bg-[var(--color-surface-muted)]"
              aria-label="بازگشت"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--color-ink)] truncate">حساب من</p>
              <p className="text-[11px] text-[var(--color-ink-muted)] truncate">
                {session ? `${session.name} · ${statusLabel}` : 'ورود به باشگاه مشتریان'}
              </p>
            </div>
          </div>
          {session && (
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-red-200/80 text-xs font-semibold text-red-600/90 hover:bg-red-50 hover:border-red-300 dark:hover:bg-red-950/30 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              خروج از حساب
            </button>
          )}
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row gap-5">
        {/* سایدبار شبیه ادمین */}
        <aside className="lg:w-48 shrink-0">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1">
            {(
              session
                ? [
                    { id: 'dashboard' as const, label: 'داشبورد', icon: LayoutDashboard },
                    { id: 'orders' as const, label: 'سفارش‌ها', icon: Gift },
                    { id: 'inbox' as const, label: inboxUnread > 0 ? `صندوق پیام (${toPersianDigits(inboxUnread)})` : 'صندوق پیام', icon: MessageCircle },
                    { id: 'profile' as const, label: 'مشخصات پستی', icon: User },
                    { id: 'share' as const, label: 'کد و پیام', icon: Gift },
                    { id: 'team' as const, label: 'زیرمجموعه', icon: Users },
                  ]
                : [{ id: 'auth' as const, label: 'ورود / عضویت', icon: User }]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 min-h-[44px] px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-[var(--color-berry)] text-white shadow-sm'
                    : 'text-[var(--color-ink-muted)] hover:bg-white dark:hover:bg-[var(--color-surface)]'
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            ))}
            {session && (
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(true)}
                className="hidden lg:flex items-center gap-2 min-h-[44px] px-3 py-2.5 rounded-xl text-xs font-semibold text-red-600/90 hover:bg-red-50 dark:hover:bg-red-950/20 mt-2 border border-transparent hover:border-red-200 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                خروج از حساب
              </button>
            )}
          </nav>
        </aside>

        {/* محتوا */}
        <main className="flex-1 min-w-0 space-y-4">
          {!session && tab !== 'auth' && (
            <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4 text-sm text-center space-y-3">
              <p>برای دیدن سفارش‌ها و بارگذاری فیش، ابتدا وارد حساب شوید.</p>
              <button type="button" onClick={() => setTab('auth')} className="px-4 py-2 rounded-xl bg-[var(--color-berry)] text-white text-xs font-bold">
                ورود / ثبت‌نام
              </button>
            </div>
          )}
          {tab === 'auth' && (
            <AuthCard
              onSuccess={(s) => {
                saveSession(s);
                syncSession(s);
                setTab('dashboard');
                void loadMe(s.phone);
              }}
            />
          )}

          {session && tab === 'dashboard' && (
            <>
              {/* اولویت اول: سفارش جاری / نیازمند اقدام */}
              {activeOrder && (
                <ActiveOrderCallout
                  order={activeOrder}
                  phone={session.phone}
                  supportWhatsApp={supportWa}
                  paymentCardNumber={payCard.number}
                  paymentCardHolder={payCard.holder}
                  onOpenOrders={() => setTab('orders')}
                  onOrderUpdated={() => {
                    void (async () => {
                      try {
                        const digits = String(session.phone).replace(/\D/g, '');
                        const res = await fetch(`/api/orders/mine?phone=${encodeURIComponent(digits)}`);
                        const data = await res.json();
                        if (data.success && Array.isArray(data.orders)) setOrders(data.orders as Order[]);
                      } catch { /* */ }
                    })();
                  }}
                  onReceiptUploaded={() => {
                    // رفرش سفارش فعال
                    void (async () => {
                      try {
                        const digits = String(session.phone).replace(/\D/g, '');
                        const res = await fetch(`/api/orders/mine?phone=${encodeURIComponent(digits)}`);
                        const data = await res.json();
                        if (data.success && Array.isArray(data.orders)) {
                          const list = data.orders as Order[];
                          const needAction = list.find((o) => {
                            try { return getOrderActionMeta(o).actionOwner === 'customer'; } catch { return false; }
                          });
                          setOrders(list);
                        }
                      } catch { /* */ }
                    })();
                  }}
                />
              )}

              {!activeOrder && (
                <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-5 text-center space-y-2">
                  <p className="text-sm font-bold text-[var(--color-ink)]">سفارش فعالی ندارید</p>
                  <p className="text-xs text-[var(--color-ink-muted)]">از فروشگاه محصول اضافه کنید و سفارش را از طریق واتساپ ثبت کنید.</p>
                  <button
                    type="button"
                    onClick={onBack}
                    className="mt-1 min-h-[44px] px-4 rounded-xl bg-[var(--color-berry)] text-white text-xs font-bold"
                  >
                    بازگشت به فروشگاه
                  </button>
                </div>
              )}

              {/* خلاصه باشگاه — جمع‌وجور */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <StatCard label="زیرمجموعه" value={toPersianDigits(user?.points ?? session.points ?? 0)} icon={Users} />
                <StatCard
                  label="تخفیف مادام‌العمر"
                  value={`${toPersianDigits(disc)}٪`}
                  icon={Percent}
                />
                <StatCard label="وضعیت" value={statusLabel} icon={User} className="col-span-2 sm:col-span-1" />
              </div>

              <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4">
                <div className="flex justify-between text-[11px] text-[var(--color-ink-muted)] mb-1.5">
                  <span>پیشرفت تا سقف {toPersianDigits(maxPct)}٪</span>
                  <span>{toPersianDigits(Math.round(progress))}٪</span>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--color-line)] overflow-hidden">
                  <div className="h-full bg-[var(--color-berry)] rounded-full" style={{ width: `${progress}%` }} />
                </div>
                {(user?.pendingDiscountPercent || 0) > 0 && (
                  <p className="mt-3 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
                    {toPersianDigits(user!.pendingDiscountPercent!)}٪ در انتظار تأیید فروشگاه
                  </p>
                )}
                <p className="mt-3 text-[11px] text-[var(--color-ink-muted)] leading-relaxed">
                  پس از فعال شدن حساب، درصد تخفیف باشگاه روی متن سفارش واتساپ به‌صورت خودکار درج می‌شود.
                </p>
              </div>
            </>
          )}

          {session && tab === 'share' && (
            <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4 space-y-3">
              <h2 className="text-sm font-bold">کد معرف و پیام تبلیغاتی</h2>
              <p className="font-mono text-lg font-bold text-[var(--color-berry)]">{code}</p>
              <p className="text-[11px] break-all font-mono bg-[var(--color-canvas)] p-2 rounded-lg">{link}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="flex-1 h-10 rounded-xl border border-[var(--color-line)] text-xs font-semibold inline-flex items-center justify-center gap-1"
                  onClick={async () => {
                    await navigator.clipboard.writeText(promo || link);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? 'کپی شد' : 'کپی پیام'}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(promo || link)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 h-10 rounded-xl bg-[#25D366] text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  واتساپ
                </a>
              </div>
              <textarea
                readOnly
                value={promo}
                rows={7}
                className="w-full text-sm border border-[var(--color-line)] rounded-xl p-3 font-mono bg-[var(--color-canvas)]"
              />
            </div>
          )}

          {session && tab === 'team' && (
            <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4">
              <h2 className="text-sm font-bold mb-3">اعضای معرفی‌شده</h2>
              {downline.length === 0 ? (
                <p className="text-xs text-[var(--color-ink-muted)]">هنوز کسی با کد شما عضو نشده است.</p>
              ) : (
                <ul className="divide-y divide-[var(--color-line)]">
                  {downline.map((d, i) => (
                    <li key={i} className="py-2.5 text-xs flex justify-between gap-2">
                      <span className="font-medium">{d.name}</span>
                      <span className="text-[var(--color-ink-muted)]">
                        {d.status === 'pending' ? 'در انتظار' : d.status === 'active' ? 'فعال' : d.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}


          {tab === 'inbox' && session && (
            <CustomerInbox
              phone={session.phone}
              autoMarkOnOpen={true}
              onUnreadChange={(n) => {
                setInboxUnread(n);
                try {
                  const actionN = orders.filter((o) => {
                    try {
                      return getOrderActionMeta(o).actionOwner === 'customer';
                    } catch {
                      return false;
                    }
                  }).length;
                  localStorage.setItem('barbibash_order_badge_v1', String(actionN + n));
                  window.dispatchEvent(
                    new CustomEvent('barbibash-order-badge', { detail: { count: actionN + n } })
                  );
                } catch { /* */ }
              }}
            />
          )}
          {session && tab === 'orders' && (
            <OrdersList phone={session.phone} supportWhatsApp={supportWa} onOrdersSynced={setOrders} shipSettings={shipSettings} />
          )}
          {session && tab === 'profile' && (
            <PostalProfile
              session={session}
              onSave={(s) => {
                saveSession(s);
                syncSession(s);
              }}
            />
          )}
        </main>
      </div>

      {/* تأییدیه امن خروج از حساب */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLogoutConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[var(--color-surface)] border border-[var(--color-line)] shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 id="logout-title" className="text-sm font-bold text-[var(--color-ink)]">
                  خروج از حساب کاربری
                </h3>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)] leading-relaxed">
                  آیا مطمئن هستید که می‌خواهید از حساب کاربری خود خارج شوید؟
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="flex-1 min-h-[48px] rounded-xl border border-[var(--color-line)] text-sm font-bold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] transition-colors"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  logout();
                }}
                className="flex-1 min-h-[48px] rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-700 transition-colors shadow-sm"
              >
                بله، خروج از حساب
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  className = '',
}: {
  label: string;
  value: string;
  icon: typeof User;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4 ${className}`}>
      <div className="flex items-center gap-1.5 text-[var(--color-ink-muted)] mb-1">
        <Icon className="w-3.5 h-3.5" />
        <span className="text-[10px] font-medium">{label}</span>
      </div>
      <p className="text-lg font-bold text-[var(--color-ink)] tabular-nums">{value}</p>
    </div>
  );
}

function AuthCard({ onSuccess }: { onSuccess: (s: CustomerSession) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [refCode, setRefCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('barbibash_auth_form_v1');
      if (raw) {
        const f = JSON.parse(raw) as { name?: string; phone?: string; refCode?: string };
        if (f.name) setName(f.name);
        if (f.phone) setPhone(f.phone);
        if (f.refCode) setRefCode(f.refCode);
      }
    } catch { /* ignore */ }
    const p = getRefFromUrl() || getPendingReferral();
    if (p) {
      setRefCode(p);
      savePendingReferral(p);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        'barbibash_auth_form_v1',
        JSON.stringify({ name, phone, refCode })
      );
    } catch { /* ignore */ }
  }, [name, phone, refCode]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      setError('شماره موبایل معتبر وارد کنید');
      setLoading(false);
      return;
    }
    try {
      // ۱) ورود کاربر قبلی
      const meRes = await fetch(`/api/referral/me?phone=${encodeURIComponent(phoneDigits)}`);
      const meData = await meRes.json().catch(() => ({}));
      if (meData.success && meData.user) {
        const u = meData.user as ReferralUser;
        clearPendingReferral();
        onSuccess({
          phone: u.phone,
          referralCode: u.referralCode,
          name: u.name,
          points: u.points,
          discountPercent: u.discountPercent,
          status: u.status,
        });
        return;
      }
      if (meData.error && String(meData.error).includes('مسدود')) {
        setError(meData.error);
        return;
      }

      // ۲) اگر /me پیدا نکرد، register با همان شماره — سرور کاربر قبلی را برمی‌گرداند
      const regRes = await fetch('/api/referral/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim() || 'عضو',
          phone: phoneDigits,
          referralCode: refCode.trim() || undefined,
        }),
      });
      const regData = await regRes.json().catch(() => ({}));
      if (!regData.success || !regData.user) {
        setError(regData.error || meData.error || 'خطا در ورود / عضویت');
        return;
      }
      const u = regData.user as ReferralUser;
      clearPendingReferral();
      setInfo(regData.message || 'ورود موفق');
      onSuccess({
        phone: u.phone,
        referralCode: u.referralCode,
        name: u.name,
        points: u.points,
        discountPercent: u.discountPercent,
        status: u.status,
      });
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-5 max-w-md space-y-3">
      <h2 className="text-sm font-bold">ورود / عضویت</h2>
      <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
        با موبایل وارد شوید. عضو جدید: نام + کد معرف اختیاری (۱٪ تخفیف مادام‌العمر پس از تأیید).
      </p>
      <form onSubmit={submit} className="space-y-3">
        <input
          required
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="موبایل *"
          className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm bg-[var(--color-canvas)]"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="نام (عضویت جدید)"
          className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm bg-[var(--color-canvas)]"
        />
        <input
          value={refCode}
          onChange={(e) => setRefCode(e.target.value.toUpperCase())}
          placeholder="کد معرف (اختیاری)"
          className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm font-mono bg-[var(--color-canvas)]"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        {info && <p className="text-xs text-emerald-600">{info}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold disabled:opacity-60"
        >
          {loading ? '…' : 'ورود / عضویت'}
        </button>
      </form>
    </div>
  );
}


function PostalProfile({
  session,
  onSave,
}: {
  session: CustomerSession;
  onSave: (s: CustomerSession) => void;
}) {
  const [name, setName] = useState(session.name || '');
  const [phone, setPhone] = useState(session.phone || '');
  const [city, setCity] = useState(session.city || '');
  const [address, setAddress] = useState(session.address || '');
  const [postalCode, setPostalCode] = useState(session.postalCode || '');
  const [email, setEmail] = useState(session.email || '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const fb = loadPostalProfileFallback();
    // اولویت با session به‌روزشده پس از checkout؛ در غیر این صورت fallback
    setName(session.name || fb?.name || '');
    setPhone(session.phone || fb?.phone || '');
    setCity(session.city || fb?.city || '');
    setAddress(session.address || fb?.address || '');
    setPostalCode(session.postalCode || fb?.postalCode || '');
    setEmail(session.email || fb?.email || '');
  }, [session.phone, session.city, session.address, session.postalCode, session.name, session.email]);

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4 space-y-3 max-w-md">
      <h2 className="text-sm font-bold">مشخصات پستی</h2>
      <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
        برای ثبت سفارش سریع در سبد خرید ذخیره می‌شود و در متن واتساپ درج می‌گردد.
      </p>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام گیرنده" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm bg-[var(--color-canvas)]" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="موبایل" inputMode="tel" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm bg-[var(--color-canvas)]" />
      <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="شهر" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm bg-[var(--color-canvas)]" />
      <textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder="آدرس کامل پستی" rows={3} className="w-full px-3 py-2 rounded-xl border border-[var(--color-line)] text-sm bg-[var(--color-canvas)]" />
      <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} placeholder="کد پستی (اختیاری)" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm bg-[var(--color-canvas)]" />
      <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ایمیل (اختیاری)" type="email" className="w-full h-11 px-3 rounded-xl border border-[var(--color-line)] text-sm bg-[var(--color-canvas)]" />
      <button
        type="button"
        className="w-full h-11 rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold"
        onClick={() => {
          onSave({
            ...session,
            name: name.trim() || session.name,
            phone: phone.trim() || session.phone,
            city: city.trim(),
            address: address.trim(),
            postalCode: postalCode.trim(),
            email: email.trim(),
          });
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }}
      >
        {saved ? 'ذخیره شد ✓' : 'ذخیره مشخصات پستی'}
      </button>
    </div>
  );
}







/** خلاصه اقلام برای نمای بسته کارت سفارش */
function summarizeOrderItems(items?: Array<{ name: string; quantity: number }>): string {
  if (!items || items.length === 0) return '';
  const first = items[0];
  const q = first.quantity > 1 ? ` × ${toPersianDigits(first.quantity)}` : '';
  const name = first.name.length > 32 ? `${first.name.slice(0, 32)}…` : first.name;
  if (items.length === 1) return `${name}${q}`;
  return `${name}${q} و ${toPersianDigits(items.length - 1)} کالای دیگر`;
}

function formatShippingMethodFa(method?: string): string {
  const map: Record<string, string> = {
    post: 'پست پیشتاز',
    tipax: 'تیپاکس',
    courier: 'پیک',
  };
  return method ? map[method] || method : '—';
}

function OrdersList({
  phone,
  supportWhatsApp,
  onOrdersSynced,
  shipSettings,
}: {
  phone: string;
  supportWhatsApp?: string;
  /** همگام‌سازی با state والد برای کارت سفارش جاری */
  onOrdersSynced?: (orders: Order[]) => void;
  shipSettings?: { tipaxEnabled?: boolean; courierAllowedCities?: string[] };
}) {
  type Row = {
    id: string;
    trackingCode: string;
    status: string;
    total: number;
    createdAt: string;
    timeline?: Array<{ at: string; message: string; internal?: boolean }>;
    customerName?: string;
    city?: string;
    address?: string;
    postalCode?: string;
    shippingMethod?: string;
    notes?: string;
    paymentReceiptUrl?: string;
    paymentReceiptUrls?: string[];
    postalTrackingNumber?: string;
    customerMessage?: string;
    cancelReason?: string;
    items?: Array<{ name: string; quantity: number }>;
    messages?: OrderMessage[];
  };
  const [orders, setOrders] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'done' | 'action'>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [uploading, setUploading] = useState<{ id: string; slot: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [editForm, setEditForm] = useState({
    customerName: '',
    city: '',
    address: '',
    postalCode: '',
    shippingMethod: 'post' as 'post' | 'tipax' | 'courier',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const statusFa: Record<string, string> = {
    pending: 'در انتظار',
    confirmed: 'منتظر پرداخت',
    awaiting_payment: 'منتظر پرداخت',
    payment_review: 'بررسی فیش',
    ready_to_ship: 'آماده‌ارسال',
    shipped: 'ارسال‌شده',
    delivered: 'تحویل',
    cancelled: 'لغو',
  };

  const load = async () => {
    setLoading(true);
    setErr('');
    try {
      const digits = String(phone || '').replace(/\D/g, '');
      const res = await fetch(`/api/orders/mine?phone=${encodeURIComponent(digits || phone)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        setOrders(data.orders);
        onOrdersSynced?.(data.orders as Order[]);
      } else setErr(data.error || 'خطا در دریافت سفارش‌ها');
    } catch {
      setErr('ارتباط با سرور برقرار نشد');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // onOrdersSynced is stable setter from parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);

  const actionNeededCount = countOrdersNeedingAction(orders as never, 'customer');

  useEffect(() => {
    try {
      localStorage.setItem('barbibash_order_badge_v1', String(actionNeededCount));
      window.dispatchEvent(
        new CustomEvent('barbibash-order-badge', {
          detail: { count: actionNeededCount },
        })
      );
    } catch {
      /* ignore */
    }
  }, [actionNeededCount]);

  const filtered = sortOrdersByActionPriority(
    orders.filter((o) => {
      if (filter === 'active') return !['delivered', 'cancelled'].includes(o.status);
      if (filter === 'done') return ['delivered', 'cancelled'].includes(o.status);
      if (filter === 'action') return getOrderActionMeta(o as never).actionOwner === 'customer';
      return true;
    }) as never
  ) as typeof orders;

  const receipts = (o: Row) =>
    (Array.isArray(o.paymentReceiptUrls) && o.paymentReceiptUrls.length
      ? o.paymentReceiptUrls
      : o.paymentReceiptUrl
        ? [o.paymentReceiptUrl]
        : []
    ).filter(Boolean).slice(0, 3);

  const onFile = async (orderId: string, slot: number, file: File | null, inputEl?: HTMLInputElement | null) => {
    if (!file) return;
    if (uploading) return; // lock against double-click
    const check = isAllowedReceiptFile(file);
    if (!check.ok) {
      setMsg(check.error);
      if (inputEl) inputEl.value = '';
      return;
    }
    setUploading({ id: orderId, slot });
    setMsg('');
    try {
      const dataUrl = await compressReceiptToDataUrl(file);
      const result = await uploadOrderReceipt({
        orderId,
        phone: String(phone || '').replace(/\D/g, ''),
        dataUrl,
        slot,
      });
      if (!result.success) throw new Error(result.error);
      setMsg('فیش ذخیره شد و برای بررسی ادمین ارسال گردید.');
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'خطا');
    } finally {
      setUploading(null);
      if (inputEl) inputEl.value = '';
    }
  };

  const removeOrder = async (orderId: string) => {
    if (!confirm('آیا از حذف این سفارش مطمئن هستید؟ موجودی کالا آزاد می‌شود.')) return;
    try {
      const res = await fetch('/api/orders/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: String(phone || '').replace(/\D/g, ''), orderId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'حذف ناموفق');
      setMsg('حذف شد');
      setOpenId(null);
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'خطا');
    }
  };

  const startEdit = (o: Row) => {
    setEditForm({
      customerName: o.customerName || '',
      city: o.city || '',
      address: o.address || '',
      postalCode: o.postalCode || '',
      shippingMethod: (o.shippingMethod as 'post' | 'tipax' | 'courier') || 'post',
    });
  };

  const saveEdit = async (orderId: string) => {
    setSavingEdit(true);
    setMsg('');
    try {
      const shipCheck = validateShippingMethod(editForm.shippingMethod, editForm.city, shipSettings);
      if (!shipCheck.ok) {
        setMsg(shipCheck.error || 'روش ارسال نامعتبر');
        setSavingEdit(false);
        return;
      }
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/customer-edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: String(phone || '').replace(/\D/g, ''), ...editForm, shippingMethod: shipCheck.method || editForm.shippingMethod }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'ذخیره ناموفق');
      setMsg('به‌روز شد');
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'خطا');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold text-[var(--color-ink)] ml-1">سفارش‌های من</h2>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border border-[var(--color-berry)] text-[var(--color-berry)] bg-white dark:bg-[var(--color-surface)] hover:bg-[var(--color-berry)] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
          title="بازخوانی لیست سفارش‌ها"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'در حال بارگذاری…' : 'بازخوانی'}
        </button>
        <div className="flex flex-wrap gap-1.5 w-full sm:w-auto sm:mr-auto">
          {(
            [
              ['all', 'همه'],
              ['action', actionNeededCount > 0 ? `نوبت من (${actionNeededCount})` : 'نوبت من'],
              ['active', 'جاری'],
              ['done', 'بایگانی'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                filter === id
                  ? 'bg-[var(--color-berry)] text-white border-[var(--color-berry)]'
                  : 'border-[var(--color-line)] text-[var(--color-ink-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {msg && <p className="text-[11px] text-[var(--color-berry)]">{msg}</p>}
      {err && <p className="text-[11px] text-red-600">{err}</p>}
      {loading ? (
        <p className="text-xs text-center text-[var(--color-ink-muted)] py-6">…</p>
      ) : filtered.length === 0 ? (
        <p className="text-xs text-center text-[var(--color-ink-muted)] py-6">سفارشی نیست</p>
      ) : (
        <ul className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] divide-y divide-[var(--color-line)] overflow-hidden">
          {filtered.map((o) => {
            const isOpen = openId === o.id;
            const canReceipt = canCustomerUploadReceipt(o as never);
            const canEdit = canCustomerEdit(o as never);
            const recs = receipts(o);
            const actionMeta = getOrderActionMeta(o as never);
            const alert = o.customerMessage || o.cancelReason;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpenId(isOpen ? null : o.id);
                    if (!isOpen) startEdit(o);
                  }}
                  className="w-full flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2.5 text-xs text-right hover:bg-[var(--color-surface-muted)]/60 cursor-pointer min-w-0"
                >
                  <span className="font-mono font-bold text-[var(--color-berry)] shrink-0 text-[11px] sm:text-xs">
                    {o.trackingCode}
                  </span>
                  <span className="shrink-0 rounded-full bg-[var(--color-surface-muted)] px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-semibold text-[var(--color-ink-muted)] whitespace-nowrap">
                    {STATUS_LABEL[o.status as keyof typeof STATUS_LABEL] || statusFa[o.status] || o.status}
                  </span>
                  {o.createdAt ? (
                    <span className="shrink-0 text-[9px] sm:text-[10px] text-[var(--color-ink-muted)] tabular-nums whitespace-nowrap hidden xs:inline min-[360px]:inline">
                      {formatDateFa(o.createdAt)}
                    </span>
                  ) : null}
                  <span className="truncate min-w-0 flex-1 text-[10px] sm:text-[11px] text-[var(--color-ink)] font-medium text-right">
                    {summarizeOrderItems(o.items) || actionMeta.actionLabel || '—'}
                  </span>
                  <span className="font-bold tabular-nums shrink-0 text-[11px] sm:text-xs text-[var(--color-ink)] whitespace-nowrap">
                    {formatToman(o.total || 0)}
                  </span>
                  <span className="text-[var(--color-ink-muted)] text-[10px] shrink-0 w-3 text-center" aria-hidden>
                    {isOpen ? '▲' : '▼'}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-3 pb-3 space-y-3 border-t border-[var(--color-line)]/60 bg-[var(--color-surface-muted)]/30">
                    <p className="text-[11px] leading-relaxed pt-2 text-[var(--color-ink)]">
                      <span className="font-bold text-[var(--color-berry)]">اقدام شما: </span>
                      {customerNextAction(o as never)}
                    </p>
                    <OrderChat
                      orderId={o.id}
                      role="customer"
                      phone={phone}
                      messages={o.messages || []}
                      onMessagesChange={(msgs) => {
                        setOrders((prev) =>
                          prev.map((x) => (x.id === o.id ? { ...x, messages: msgs } : x))
                        );
                      }}
                    />
                    {supportWhatsApp && (
                      <a
                        href={whatsAppUrl(supportWhatsApp, buildOrderWhatsAppText(o as never, 'customer'))}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex w-full items-center justify-center px-3 py-2 rounded-lg border border-emerald-500 text-emerald-700 text-[11px] font-bold"
                      >
                        پیگیری سریع در واتساپ
                      </a>
                    )}
                    {o.status !== 'cancelled' && (
                      <OrderStepper status={o.status} order={o as never} />
                    )}
                    {alert && o.status === 'cancelled' && (
                      <p className="text-[11px] leading-relaxed text-red-800 dark:text-red-200">
                        <span className="font-bold">علت: </span>
                        {alert}
                      </p>
                    )}

                    {/* اقلام */}
                    {o.items && o.items.length > 0 && (
                      <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-2.5 space-y-1.5">
                        <p className="text-[10px] font-bold text-[var(--color-ink-muted)]">جزئیات اقلام</p>
                        <ul className="space-y-1">
                          {o.items.map((it, idx) => (
                            <li key={idx} className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-ink)]">
                              <span className="min-w-0 truncate">{it.name}</span>
                              <span className="tabular-nums shrink-0 font-semibold">
                                × {toPersianDigits(it.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* گیرنده و ارسال */}
                    <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-2.5 space-y-1 text-[11px]">
                      <p className="text-[10px] font-bold text-[var(--color-ink-muted)]">گیرنده و ارسال</p>
                      <p className="text-[var(--color-ink)]">
                        <span className="text-[var(--color-ink-muted)]">نام: </span>
                        {o.customerName || '—'}
                      </p>
                      <p className="text-[var(--color-ink)] leading-relaxed">
                        <span className="text-[var(--color-ink-muted)]">آدرس: </span>
                        {[o.city, o.address, o.postalCode ? `کدپستی ${o.postalCode}` : '']
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </p>
                      <p className="text-[var(--color-ink)]">
                        <span className="text-[var(--color-ink-muted)]">روش ارسال: </span>
                        {formatShippingMethodFa(o.shippingMethod)}
                      </p>
                      {o.postalTrackingNumber ? (
                        <p className="flex flex-wrap items-center gap-1.5 text-[var(--color-ink)]">
                          <span className="text-[var(--color-ink-muted)]">کد رهگیری پستی:</span>
                          <span className="font-mono font-bold" dir="ltr">{o.postalTrackingNumber}</span>
                          <button
                            type="button"
                            className="px-1.5 py-0.5 rounded border border-[var(--color-line)] text-[9px] font-bold text-[var(--color-berry)] cursor-pointer"
                            onClick={() => {
                              void navigator.clipboard?.writeText(String(o.postalTrackingNumber || '')).then(
                                () => setMsg('کد رهگیری پستی کپی شد'),
                                () => setMsg('کپی ناموفق بود')
                              );
                            }}
                          >
                            کپی
                          </button>
                        </p>
                      ) : null}
                    </div>

                    {/* تاریخچه وضعیت */}
                    {(o.timeline || []).filter((e) => !e.internal).length > 0 && (
                      <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-2.5 space-y-1.5">
                        <p className="text-[10px] font-bold text-[var(--color-ink-muted)]">تاریخچه وضعیت</p>
                        <ul className="text-[10px] text-[var(--color-ink-muted)] space-y-1 border-r-2 border-[var(--color-line)] pr-2">
                          {(o.timeline || [])
                            .filter((e) => !e.internal)
                            .map((e, i) => (
                              <li key={i}>
                                <span className="tabular-nums">{formatDateFa(e.at)}</span>
                                {' — '}
                                {e.message}
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}
                    {canEdit && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                        <input
                          value={editForm.customerName}
                          onChange={(e) => setEditForm((f) => ({ ...f, customerName: e.target.value }))}
                          placeholder="نام"
                          className="h-9 px-2 rounded-lg border border-[var(--color-line)] text-xs"
                        />
                        <input
                          value={editForm.city}
                          onChange={(e) => setEditForm((f) => ({ ...f, city: e.target.value }))}
                          placeholder="شهر"
                          className="h-9 px-2 rounded-lg border border-[var(--color-line)] text-xs"
                        />
                        <input
                          value={editForm.address}
                          onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
                          placeholder="آدرس"
                          className="h-9 px-2 rounded-lg border border-[var(--color-line)] text-xs sm:col-span-2"
                        />
                        <input
                          value={editForm.postalCode}
                          onChange={(e) => setEditForm((f) => ({ ...f, postalCode: e.target.value }))}
                          placeholder="کد پستی"
                          className="h-9 px-2 rounded-lg border border-[var(--color-line)] text-xs"
                        />
                        <div className="sm:col-span-2 space-y-1.5 pt-1">
                          <p className="text-[10px] font-bold text-[var(--color-ink-muted)]">نحوه ارسال</p>
                          {getShippingOptions(editForm.city, shipSettings).map((m) => {
                            const enabled = m.enabled;
                            return (
                              <label
                                key={m.id}
                                className={`flex items-start gap-2 text-[11px] ${enabled ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
                              >
                                <input
                                  type="radio"
                                  name={`ship-${o.id}`}
                                  className="mt-0.5"
                                  checked={editForm.shippingMethod === m.id}
                                  disabled={!enabled}
                                  onChange={() => {
                                    if (enabled) setEditForm((f) => ({ ...f, shippingMethod: m.id }));
                                  }}
                                />
                                <span>
                                  {m.label}
                                  {!enabled && m.hint ? (
                                    <span className="block text-[10px] text-[var(--color-ink-muted)]">{m.hint}</span>
                                  ) : null}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                        <div className="flex gap-1.5 sm:col-span-2">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => void saveEdit(o.id)}
                            className="h-9 px-3 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold"
                          >
                            ذخیره
                          </button>
                          {canCustomerDelete(o as never) && (
                            <button
                              type="button"
                              onClick={() => void removeOrder(o.id)}
                              className="h-9 px-3 rounded-lg border border-red-200 text-red-600 text-[11px] font-semibold"
                            >
                              حذف
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {/* فیش‌های آپلودشده + آپلود */}
                    <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-2.5 space-y-2">
                      <p className="text-[10px] font-bold text-[var(--color-ink-muted)]">فیش‌های واریزی</p>
                      <div className="flex flex-wrap gap-1.5">
                        {recs.map((url, idx) => (
                          <a
                            key={`r-${idx}`}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="relative w-16 h-16 rounded-lg border border-[var(--color-line)] overflow-hidden bg-[var(--color-surface-muted)]"
                            title="بزرگ‌نمایی فیش"
                          >
                            <img src={url} alt={`فیش ${toPersianDigits(idx + 1)}`} className="w-full h-full object-cover" />
                          </a>
                        ))}
                        {canReceipt &&
                          [0, 1, 2].map((slot) => {
                            if (recs[slot]) return null;
                            const busy = uploading?.id === o.id && uploading.slot === slot;
                            return (
                              <label
                                key={`u-${slot}`}
                                className="relative w-16 h-16 rounded-lg border border-dashed border-[var(--color-line)] overflow-hidden cursor-pointer bg-[var(--color-surface-muted)]/50"
                              >
                                <span className="absolute inset-0 flex items-center justify-center text-[10px] text-[var(--color-ink-muted)] font-bold">
                                  + فیش
                                </span>
                                <input
                                  type="file"
                                  className="sr-only"
                                  disabled={!!uploading}
                                  accept={RECEIPT_ACCEPT}
                                  onChange={(e) => void onFile(o.id, slot, e.target.files?.[0] || null, e.target)}
                                />
                                {busy && (
                                  <span className="absolute inset-0 bg-black/40 text-white text-[9px] flex items-center justify-center">
                                    …
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        {!canReceipt && recs.length === 0 && (
                          <span className="text-[10px] text-[var(--color-ink-muted)]">فیشی ثبت نشده</span>
                        )}
                      </div>
                      {msg && msg.includes('فیش') && (
                        <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 space-y-2">
                          <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 leading-relaxed">
                            تصویر فیش واریزی با موفقیت ثبت شد و در صف بررسی ادمین قرار گرفت
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setMsg('');
                              setOpenId(null);
                            }}
                            className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            تأیید و بستن
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}


export default AccountPage;

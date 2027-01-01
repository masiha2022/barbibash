/**
 * صفحه حساب من — لی‌اوت شبیه پنل ادمین + خروج
 * مسیر: /account
 */
import { FormEvent, useCallback, useEffect, useState } from 'react';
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
} from 'lucide-react';
import {
  buildReferralLink,
  clearPendingReferral,
  clearSession,
  getPendingReferral,
  getRefFromUrl,
  getSession,
  savePendingReferral,
  saveSession,
  type CustomerSession,
} from '../utils/referral';
import type { ReferralUser } from '../types-referral';
import { toPersianDigits } from '../utils/format';

interface Props {
  onBack: () => void;
  onSessionChange?: (s: CustomerSession | null) => void;
}

type Tab = 'dashboard' | 'share' | 'team' | 'profile' | 'orders' | 'auth';

export function AccountPage({ onBack, onSessionChange }: Props) {
  const [session, setSession] = useState<CustomerSession | null>(() => getSession());
  const [tab, setTab] = useState<Tab>(() => (getSession() ? 'dashboard' : 'auth'));
  const [user, setUser] = useState<ReferralUser | null>(null);
  const [promo, setPromo] = useState('');
  const [downline, setDownline] = useState<Array<{ name: string; phone: string; status: string }>>([]);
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
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--color-line)] text-xs font-semibold text-[var(--color-ink-muted)] hover:text-red-600 hover:border-red-200"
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
                    { id: 'share' as const, label: 'کد و پیام', icon: Gift },
                    { id: 'team' as const, label: 'زیرمجموعه', icon: Users },
                    { id: 'profile' as const, label: 'مشخصات پستی', icon: User },
                    { id: 'orders' as const, label: 'سفارش‌ها', icon: Gift },
                  ]
                : [{ id: 'auth' as const, label: 'ورود / عضویت', icon: User }]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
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
                onClick={logout}
                className="hidden lg:flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold text-[var(--color-ink-muted)] hover:text-red-600 hover:bg-white mt-2 border border-transparent hover:border-red-100"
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


          {session && tab === 'orders' && <OrdersList phone={session.phone} />}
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





function OrdersList({ phone }: { phone: string }) {
  type Row = {
    id: string;
    trackingCode: string;
    status: string;
    total: number;
    createdAt: string;
    customerName?: string;
    city?: string;
    address?: string;
    postalCode?: string;
    shippingMethod?: string;
    shippingNote?: string;
    notes?: string;
    paymentReceiptUrl?: string;
    paymentReceiptUrls?: string[];
    paymentReceiptAt?: string;
    postalTrackingNumber?: string;
    customerMessage?: string;
    cancelReason?: string;
    items?: Array<{ name: string; quantity: number }>;
  };
  const [orders, setOrders] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState<
    'all' | 'pending' | 'confirmed' | 'payment_review' | 'ready_to_ship' | 'shipped' | 'done'
  >('all');
  const [uploading, setUploading] = useState<{ id: string; slot: number } | null>(null);
  const [msg, setMsg] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    customerName: '',
    city: '',
    address: '',
    postalCode: '',
    shippingMethod: 'post' as 'post' | 'tipax' | 'courier',
    notes: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const statusFa: Record<string, string> = {
    pending: 'در انتظار تأیید',
    confirmed: 'تأیید شده — منتظر فیش',
    payment_review: 'بررسی فیش',
    ready_to_ship: 'آماده ارسال',
    shipped: 'ارسال شده',
    delivered: 'تحویل شده',
    cancelled: 'لغو شده',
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
      } else {
        setErr(data.error || 'خطا در دریافت سفارش‌ها');
      }
    } catch {
      setErr('ارتباط با سرور برقرار نشد');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [phone]);

  const filtered = orders.filter((o) => {
    if (filter === 'all') return true;
    if (filter === 'done') return o.status === 'delivered' || o.status === 'cancelled';
    return o.status === filter;
  });

  const receiptList = (o: Row): string[] => {
    if (Array.isArray(o.paymentReceiptUrls) && o.paymentReceiptUrls.length) {
      return o.paymentReceiptUrls.filter(Boolean).slice(0, 3);
    }
    return o.paymentReceiptUrl ? [o.paymentReceiptUrl] : [];
  };

  const onFile = async (orderId: string, slot: number, file: File | null) => {
    if (!file) return;
    setUploading({ id: orderId, slot });
    setMsg('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('خواندن فایل ناموفق'));
        reader.readAsDataURL(file);
      });
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/receipt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: String(phone || '').replace(/\D/g, ''),
          receiptDataUrl: dataUrl,
          slot,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'بارگذاری فیش ناموفق');
      setMsg(slot >= 0 ? 'فیش ذخیره / تعویض شد' : 'فیش بارگذاری شد');
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'خطا در بارگذاری فیش');
    } finally {
      setUploading(null);
    }
  };

  const removeOrder = async (orderId: string) => {
    if (!confirm('حذف این درخواست؟')) return;
    try {
      const res = await fetch('/api/orders/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: String(phone || '').replace(/\D/g, ''),
          orderId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'حذف ناموفق');
      setMsg('سفارش حذف شد');
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'خطا');
    }
  };

  const startEdit = (o: Row) => {
    setEditingId(o.id);
    setEditForm({
      customerName: o.customerName || '',
      city: o.city || '',
      address: o.address || '',
      postalCode: o.postalCode || '',
      shippingMethod: (o.shippingMethod as 'post' | 'tipax' | 'courier') || 'post',
      notes: o.notes || '',
    });
  };

  const saveEdit = async (orderId: string) => {
    setSavingEdit(true);
    setMsg('');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/customer-edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: String(phone || '').replace(/\D/g, ''),
          ...editForm,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'ذخیره ناموفق');
      setMsg('مشخصات سفارش به‌روز شد');
      setEditingId(null);
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'خطا در ویرایش');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', 'همه'],
            ['pending', 'در انتظار'],
            ['confirmed', 'منتظر فیش'],
            ['payment_review', 'بررسی فیش'],
            ['shipped', 'ارسال'],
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

      {msg && (
        <p className="text-xs text-[var(--color-berry)] bg-[var(--color-surface-muted)] rounded-lg px-3 py-2">
          {msg}
        </p>
      )}
      {err && <p className="text-xs text-red-600">{err}</p>}
      {loading ? (
        <p className="text-sm text-[var(--color-ink-muted)] text-center py-8">در حال بارگذاری…</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-[var(--color-ink-muted)] text-center py-8">سفارشی نیست</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => {
            const receipts = receiptList(o);
            const canReceipt = o.status === 'confirmed' || o.status === 'payment_review';
            const canEdit = o.status === 'pending' || o.status === 'confirmed';
            return (
              <div
                key={o.id}
                className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-[var(--color-berry)]">{o.trackingCode}</p>
                    <p className="text-[11px] text-[var(--color-ink-muted)] mt-0.5">
                      {statusFa[o.status] || o.status}
                      {o.postalTrackingNumber ? ` · رهگیری: ${o.postalTrackingNumber}` : ''}
                    </p>
                  </div>
                  <p className="text-sm font-bold tabular-nums">
                    {(o.total || 0).toLocaleString('fa-IR')} تومان
                  </p>
                </div>

                {(o.customerMessage || o.cancelReason) && (
                  <div
                    className={`text-xs leading-relaxed rounded-lg px-3 py-2 border ${
                      o.status === 'cancelled'
                        ? 'bg-red-50 border-red-100 text-red-800 dark:bg-red-950/30 dark:border-red-900/40 dark:text-red-200'
                        : 'bg-amber-50 border-amber-100 text-amber-900 dark:bg-amber-950/20 dark:border-amber-900/40'
                    }`}
                  >
                    <span className="font-bold">پیام فروشگاه: </span>
                    {o.customerMessage || o.cancelReason}
                  </div>
                )}

                {o.items && o.items.length > 0 && (
                  <ul className="text-[11px] text-[var(--color-ink-muted)] space-y-0.5">
                    {o.items.map((it, i) => (
                      <li key={i}>
                        {it.name} × {it.quantity}
                      </li>
                    ))}
                  </ul>
                )}

                {canEdit && editingId === o.id && (
                  <div className="space-y-2 border-t border-[var(--color-line)] pt-3">
                    <p className="text-xs font-bold">ویرایش مشخصات پستی سفارش</p>
                    <input
                      value={editForm.customerName}
                      onChange={(e) => setEditForm((f) => ({ ...f, customerName: e.target.value }))}
                      placeholder="نام گیرنده"
                      className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm"
                    />
                    <input
                      value={editForm.city}
                      onChange={(e) => setEditForm((f) => ({ ...f, city: e.target.value }))}
                      placeholder="شهر"
                      className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm"
                    />
                    <textarea
                      value={editForm.address}
                      onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
                      placeholder="آدرس"
                      rows={2}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--color-line)] text-sm"
                    />
                    <input
                      value={editForm.postalCode}
                      onChange={(e) => setEditForm((f) => ({ ...f, postalCode: e.target.value }))}
                      placeholder="کد پستی"
                      className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm"
                    />
                    <select
                      value={editForm.shippingMethod}
                      onChange={(e) =>
                        setEditForm((f) => ({
                          ...f,
                          shippingMethod: e.target.value as 'post' | 'tipax' | 'courier',
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm"
                    >
                      <option value="post">پست</option>
                      <option value="tipax">تیپاکس</option>
                      <option value="courier">پیک</option>
                    </select>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => void saveEdit(o.id)}
                        className="flex-1 h-10 rounded-lg bg-[var(--color-berry)] text-white text-xs font-bold disabled:opacity-60"
                      >
                        {savingEdit ? '…' : 'ذخیره'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 h-10 rounded-lg border border-[var(--color-line)] text-xs font-semibold"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {canReceipt && (
                  <div className="border-t border-[var(--color-line)] pt-3 space-y-2">
                    <p className="text-xs font-bold">فیش واریزی (تا ۳ تصویر — امکان تعویض)</p>
                    <div className="grid grid-cols-3 gap-2">
                      {[0, 1, 2].map((slot) => {
                        const url = receipts[slot];
                        const busy = uploading?.id === o.id && uploading.slot === slot;
                        return (
                          <div
                            key={slot}
                            className="relative aspect-square rounded-lg border border-dashed border-[var(--color-line)] overflow-hidden bg-[var(--color-surface-muted)]"
                          >
                            {url ? (
                              <img src={url} alt={`فیش ${slot + 1}`} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-[var(--color-ink-muted)]">
                                خالی
                              </div>
                            )}
                            <label className="absolute inset-x-0 bottom-0 bg-black/55 text-white text-[10px] text-center py-1 cursor-pointer font-semibold">
                              {busy ? '…' : url ? 'تعویض' : 'آپلود'}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={!!uploading}
                                onChange={(e) => void onFile(o.id, slot, e.target.files?.[0] || null)}
                              />
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {canEdit && editingId !== o.id && (
                    <button
                      type="button"
                      onClick={() => startEdit(o)}
                      className="text-xs font-semibold text-[var(--color-berry)]"
                    >
                      ویرایش مشخصات
                    </button>
                  )}
                  {o.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void removeOrder(o.id)}
                      className="text-xs font-semibold text-red-600"
                    >
                      حذف درخواست
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


export default AccountPage;


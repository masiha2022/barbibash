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
    paymentReceiptUrl?: string;
    postalTrackingNumber?: string;
    shippingMethod?: string;
    items?: Array<{ name: string; quantity: number }>;
  };
  const [orders, setOrders] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'confirmed' | 'payment_review' | 'ready_to_ship' | 'shipped' | 'done'>('all');
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const statusFa: Record<string, string> = {
    pending: 'در انتظار تأیید',
    confirmed: 'تأیید شده',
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
        try {
          const seenRaw = localStorage.getItem('barbibash_order_seen_v1');
          const seen = seenRaw ? (JSON.parse(seenRaw) as Record<string, string>) : {};
          for (const o of data.orders as Array<{ id: string; status: string }>) {
            seen[o.id] = o.status;
          }
          localStorage.setItem('barbibash_order_seen_v1', JSON.stringify(seen));
          localStorage.setItem('barbibash_order_badge_v1', '0');
          window.dispatchEvent(new Event('barbibash-order-badge'));
        } catch { /* ignore */ }
      } else setErr(data.error || 'خطا در دریافت');
    } catch {
      setErr('خطا در دریافت سفارش‌ها');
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

  const notify = (text: string) => {
    setMsg(text);
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('باربی باش', { body: text });
      }
    } catch { /* ignore */ }
    setTimeout(() => setMsg(''), 3500);
  };

  const onFile = async (orderId: string, file: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 1_800_000) {
      setErr('حجم تصویر حداکثر ۱٫۸ مگابایت');
      return;
    }
    setUploadingId(orderId);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(new Error('fail'));
        r.readAsDataURL(file);
      });
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/receipt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, receiptDataUrl: dataUrl }),
      });
      const data = await res.json();
      if (!data.success) setErr(data.error || 'بارگذاری ناموفق');
      else {
        notify('فیش ارسال شد و در صف بررسی قرار گرفت');
        await load();
      }
    } catch {
      setErr('خطا در بارگذاری فیش');
    } finally {
      setUploadingId(null);
    }
  };

  const removeOrder = async (id: string) => {
    if (!confirm('این سفارش حذف شود؟ (فقط درخواست‌های در انتظار)')) return;
    try {
      const res = await fetch('/api/orders/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, orderId: id }),
      });
      const data = await res.json();
      if (!data.success) {
        setErr(data.error || 'حذف ممکن نیست');
        return;
      }
      notify('سفارش حذف شد');
      setOrders((prev) => prev.filter((o) => o.id !== id));
    } catch {
      setErr('خطا در حذف');
    }
  };

  const filters: Array<{ id: typeof filter; label: string }> = [
    { id: 'all', label: 'همه' },
    { id: 'pending', label: 'در انتظار' },
    { id: 'confirmed', label: 'تأیید شده' },
    { id: 'payment_review', label: 'بررسی فیش' },
    { id: 'ready_to_ship', label: 'آماده ارسال' },
    { id: 'shipped', label: 'ارسال شده' },
    { id: 'done', label: 'پایان‌یافته' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              filter === f.id
                ? 'bg-[var(--color-berry)] text-white border-[var(--color-berry)]'
                : 'border-[var(--color-line)] text-[var(--color-ink-muted)]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {msg && <p className="text-xs text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2">{msg}</p>}
      {err && <p className="text-xs text-red-600">{err}</p>}
      {loading ? (
        <p className="text-xs text-[var(--color-ink-muted)]">در حال بارگذاری…</p>
      ) : (
        <div className="rounded-xl border border-[var(--color-line)] overflow-x-auto bg-white dark:bg-[var(--color-surface)]">
          <table className="w-full text-right text-xs min-w-[520px]">
            <thead>
              <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)]">
                <th className="py-2.5 px-3 font-semibold">کد</th>
                <th className="py-2.5 px-3 font-semibold">مرسوله</th>
                <th className="py-2.5 px-3 font-semibold">مبلغ</th>
                <th className="py-2.5 px-3 font-semibold">وضعیت</th>
                <th className="py-2.5 px-3 font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)]">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--color-ink-muted)]">
                    سفارشی در این فیلتر نیست
                  </td>
                </tr>
              )}
              {filtered.map((o) => (
                <tr key={o.id} className="align-middle">
                  <td className="py-2.5 px-3 font-mono font-bold text-[var(--color-berry)]">{o.trackingCode}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                    {o.postalTrackingNumber || '—'}
                  </td>
                  <td className="py-2.5 px-3 tabular-nums font-semibold whitespace-nowrap">
                    {(o.total || 0).toLocaleString('fa-IR')}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">{statusFa[o.status] || o.status}</td>
                  <td className="py-2.5 px-3">
                    <div className="inline-flex flex-wrap gap-2 items-center">
                      {(o.status === 'confirmed' || o.status === 'payment_review') && (
                        <label className="cursor-pointer text-[var(--color-berry)] font-semibold">
                          {uploadingId === o.id ? '…' : o.paymentReceiptUrl ? 'تعویض فیش' : 'فیش'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingId === o.id}
                            onChange={(e) => void onFile(o.id, e.target.files?.[0] || null)}
                          />
                        </label>
                      )}
                      {o.status === 'pending' && (
                        <button type="button" onClick={() => void removeOrder(o.id)} className="text-red-600 font-semibold">
                          حذف
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default AccountPage;


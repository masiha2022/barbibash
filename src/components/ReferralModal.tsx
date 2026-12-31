/**
 * مودال رفرال: ثبت‌نام | ورود | پروفایل | داشبورد | خروج
 * دکمه‌های بنر باید initialTab جدا بفرستند
 */
import { useEffect, useState, FormEvent } from 'react';
import { X, LogOut } from 'lucide-react';
import {
  buildReferralLink,
  clearPendingReferral,
  clearSession,
  getPendingReferral,
  getRefFromUrl,
  getSession,
  savePendingReferral,
  saveSession,
} from '../utils/referral';
import type { ReferralUser } from '../types-referral';

export type ReferralModalTab = 'register' | 'login' | 'dashboard' | 'profile';

interface Props {
  open: boolean;
  onClose: () => void;
  initialTab?: ReferralModalTab;
}

export function ReferralModal({ open, onClose, initialTab = 'register' }: Props) {
  const [tab, setTab] = useState<ReferralModalTab>(initialTab);
  const [session, setSession] = useState(getSession());

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSession(getSession());
    }
  }, [open, initialTab]);

  if (!open) return null;

  const logout = () => {
    clearSession();
    setSession(null);
    setTab('login');
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-[#FFF7FA] dark:bg-[#150B13] rounded-t-2xl sm:rounded-2xl shadow-2xl"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-3 bg-white/95 dark:bg-[#1E111A]/95 border-b border-[#F1DBE4] dark:border-[#3A2233] backdrop-blur">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'register' as const, label: 'ثبت‌نام' },
                { id: 'login' as const, label: 'ورود' },
                { id: 'dashboard' as const, label: 'داشبورد' },
                { id: 'profile' as const, label: 'پروفایل' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`text-xs px-2.5 py-1.5 rounded-full font-semibold ${
                  tab === t.id ? 'bg-[#C62872] text-white' : 'bg-[#F8EEF2] dark:bg-[#2A1520] text-[#2A1320] dark:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {session && (
              <button type="button" onClick={logout} className="p-2 rounded-full hover:bg-[#F8EEF2]" title="خروج" aria-label="خروج">
                <LogOut className="w-4 h-4 text-[#6C4F5E]" />
              </button>
            )}
            <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-[#F8EEF2]" aria-label="بستن">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {tab === 'register' && (
            <RegisterView
              onDone={(u, promo) => {
                saveSession({
                  phone: u.phone,
                  referralCode: u.referralCode,
                  name: u.name,
                  points: u.points,
                  discountPercent: u.discountPercent,
                });
                setSession(getSession());
                setTab('dashboard');
              }}
            />
          )}
          {tab === 'login' && (
            <LoginView
              onDone={(u, promo) => {
                saveSession({
                  phone: u.phone,
                  referralCode: u.referralCode,
                  name: u.name,
                  points: u.points,
                  discountPercent: u.discountPercent,
                });
                setSession(getSession());
                setTab('dashboard');
              }}
            />
          )}
          {tab === 'dashboard' && <DashboardView session={session} onNeedLogin={() => setTab('login')} />}
          {tab === 'profile' && (
            <ProfileView
              session={session}
              onNeedLogin={() => setTab('login')}
              onSaved={(s) => {
                saveSession(s);
                setSession(s);
              }}
              onLogout={logout}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ExplainBox() {
  return (
    <div className="mb-4 rounded-xl bg-[#FFF0F5] dark:bg-[#2A1520] border border-[#F1DBE4] dark:border-[#3A2233] p-3 text-xs text-[#6C4F5E] dark:text-[#C0B1B8] leading-relaxed space-y-1.5">
      <p className="font-bold text-[#C62872]">چطور کار می‌کند؟</p>
      <p>۱) ثبت‌نام کنید و کد معرف اختصاصی بگیرید.</p>
      <p>۲) پست آماده را در واتساپ / تلگرام / اینستاگرام بفرستید.</p>
      <p>۳) با هر نفر که با لینک شما ثبت‌نام کند، <strong>۱٪ تخفیف</strong> به حساب شما اضافه می‌شود.</p>
    </div>
  );
}

function RegisterView({ onDone }: { onDone: (u: ReferralUser, promo: string) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [refCode, setRefCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fromUrl = getRefFromUrl();
    if (fromUrl) {
      setRefCode(fromUrl);
      savePendingReferral(fromUrl);
    } else setRefCode(getPendingReferral());
    const s = getSession();
    if (s?.name) setName(s.name);
    if (s?.phone) setPhone(s.phone);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/referral/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim(), referralCode: refCode || undefined }),
      });
      const data = await res.json();
      if (!data.success || !data.user) {
        setError(data.error || 'خطا در ثبت‌نام');
        return;
      }
      clearPendingReferral();
      onDone(data.user, data.promoPost || '');
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h3 className="text-base font-bold text-[#2A1320] dark:text-white mb-1">ثبت‌نام در طرح معرفی</h3>
      <ExplainBox />
      {refCode && (
        <p className="mb-3 text-xs text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg px-3 py-2">
          کد معرف از لینک: <strong className="font-mono">{refCode}</strong>
        </p>
      )}
      <form onSubmit={submit} className="space-y-3">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="نام"
          className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] text-sm"
        />
        <input
          required
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="موبایل 09xxxxxxxxx"
          className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] text-sm"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button type="submit" disabled={loading} className="w-full h-11 rounded-xl bg-[#C62872] text-white text-sm font-bold disabled:opacity-60">
          {loading ? '...' : 'ثبت‌نام و دریافت کد + پست تبلیغاتی'}
        </button>
      </form>
    </div>
  );
}

function LoginView({ onDone }: { onDone: (u: ReferralUser, promo: string) => void }) {
  const [phone, setPhone] = useState(getSession()?.phone || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`/api/referral/me?phone=${encodeURIComponent(phone.replace(/\D/g, ''))}`);
      const data = await res.json();
      if (!data.success || !data.user) {
        setError(data.error || 'حسابی با این شماره یافت نشد. ابتدا ثبت‌نام کنید.');
        return;
      }
      onDone(data.user, data.promoPost || '');
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h3 className="text-base font-bold text-[#2A1320] dark:text-white mb-1">ورود به حساب معرف</h3>
      <p className="text-xs text-[#6C4F5E] mb-4">با همان شماره موبایلی که ثبت‌نام کرده‌اید وارد شوید.</p>
      <form onSubmit={submit} className="space-y-3">
        <input
          required
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="موبایل"
          className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] text-sm"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button type="submit" disabled={loading} className="w-full h-11 rounded-xl bg-[#C62872] text-white text-sm font-bold">
          {loading ? '...' : 'ورود و مشاهده داشبورد'}
        </button>
      </form>
    </div>
  );
}

function DashboardView({
  session,
  onNeedLogin,
}: {
  session: ReturnType<typeof getSession>;
  onNeedLogin: () => void;
}) {
  const [user, setUser] = useState<ReferralUser | null>(null);
  const [promo, setPromo] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!session?.phone) {
      onNeedLogin();
      return;
    }
    (async () => {
      try {
        const res = await fetch(`/api/referral/me?phone=${encodeURIComponent(session.phone)}`);
        const data = await res.json();
        if (!data.success) {
          setError(data.error || 'خطا');
          return;
        }
        setUser(data.user);
        setPromo(data.promoPost || '');
      } catch {
        setError('خطا در ارتباط');
      }
    })();
  }, [session, onNeedLogin]);

  if (!session) return null;

  const link =
    user && typeof window !== 'undefined' ? buildReferralLink(window.location.origin, user.referralCode) : '';

  return (
    <div className="space-y-3">
      <h3 className="text-base font-bold text-[#2A1320] dark:text-white">داشبورد و پست تبلیغاتی</h3>
      <ExplainBox />
      {error && <p className="text-xs text-red-600">{error}</p>}
      {user && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white dark:bg-[#1E111A] border border-[#F1DBE4] p-3 text-center">
              <p className="text-[10px] text-[#6C4F5E]">معرفی موفق</p>
              <p className="text-xl font-bold text-[#C62872]">{user.points}</p>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#1E111A] border border-[#F1DBE4] p-3 text-center">
              <p className="text-[10px] text-[#6C4F5E]">تخفیف شما</p>
              <p className="text-xl font-bold text-[#C62872]">{user.discountPercent}٪</p>
            </div>
          </div>
          <p className="text-sm">
            کد شما: <strong className="font-mono text-[#C62872]">{user.referralCode}</strong>
          </p>
          <p className="text-[11px] break-all font-mono bg-white dark:bg-[#1E111A] p-2 rounded-lg border border-[#F1DBE4]">{link}</p>
          <div>
            <p className="text-xs font-semibold mb-1">پیام تبلیغاتی آماده‌شده برای شما</p>
            <textarea readOnly value={promo} rows={8} className="w-full text-sm border border-[#F1DBE4] rounded-xl p-3 font-mono bg-white dark:bg-[#1E111A]" />
            <button
              type="button"
              className="mt-2 w-full h-11 rounded-xl bg-[#C62872] text-white text-sm font-bold"
              onClick={async () => {
                await navigator.clipboard.writeText(promo || link);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? 'کپی شد ✓' : 'کپی پیام برای اشتراک‌گذاری'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ProfileView({
  session,
  onNeedLogin,
  onSaved,
  onLogout,
}: {
  session: ReturnType<typeof getSession>;
  onNeedLogin: () => void;
  onSaved: (s: NonNullable<ReturnType<typeof getSession>>) => void;
  onLogout: () => void;
}) {
  const [name, setName] = useState(session?.name || '');
  const [phone, setPhone] = useState(session?.phone || '');

  useEffect(() => {
    if (!session) onNeedLogin();
  }, [session, onNeedLogin]);

  if (!session) return null;

  return (
    <div className="space-y-3">
      <h3 className="text-base font-bold text-[#2A1320] dark:text-white">پروفایل (برای ثبت سریع‌تر)</h3>
      <p className="text-xs text-[#6C4F5E]">این اطلاعات فقط روی دستگاه شما ذخیره می‌شود و فرم‌های بعدی را پر می‌کند.</p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="نام"
        className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] text-sm"
      />
      <input
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="موبایل"
        className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#1E111A] text-sm"
      />
      <p className="text-xs font-mono text-[#C62872]">کد معرف: {session.referralCode}</p>
      <button
        type="button"
        className="w-full h-11 rounded-xl bg-[#C62872] text-white text-sm font-bold"
        onClick={() =>
          onSaved({
            ...session,
            name: name.trim() || session.name,
            phone: phone.trim() || session.phone,
          })
        }
      >
        ذخیره پروفایل
      </button>
      <button type="button" onClick={onLogout} className="w-full h-10 rounded-xl border border-[#F1DBE4] text-sm text-[#6C4F5E]">
        خروج از حساب
      </button>
    </div>
  );
}

export default ReferralModal;

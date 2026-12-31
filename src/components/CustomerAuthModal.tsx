/**
 * ورود مشتری / ادمین + داشبورد کاربری
 */
import { FormEvent, useEffect, useState } from 'react';
import { X, LogOut, Shield } from 'lucide-react';
import { api, setStoredAdminToken } from '../api';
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

export type AuthView = 'auth' | 'dashboard' | 'admin-login';

interface Props {
  open: boolean;
  onClose: () => void;
  initialView?: AuthView;
  /** پس از ورود موفق ادمین */
  onAdminLogin?: () => void;
  /** برای نمایش سفارش‌های کاربر از سبد/API در آینده */
  brandName?: string;
}

export function CustomerAuthModal({
  open,
  onClose,
  initialView = 'auth',
  onAdminLogin,
}: Props) {
  const [view, setView] = useState<AuthView>(initialView);
  const [session, setSession] = useState<CustomerSession | null>(null);

  useEffect(() => {
    if (!open) return;
    const s = getSession();
    setSession(s);
    if (initialView === 'auth') setView(s ? 'dashboard' : 'auth');
    else setView(initialView);
  }, [open, initialView]);

  if (!open) return null;

  const logout = () => {
    clearSession();
    setSession(null);
    setView('auth');
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-white dark:bg-[#1E111A] rounded-t-2xl sm:rounded-2xl shadow-2xl"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 border-b border-[#F1DBE4] dark:border-[#3A2233] bg-white/95 dark:bg-[#1E111A]/95">
          <p className="text-sm font-bold text-[#2A1320] dark:text-white">
            {view === 'admin-login' ? 'ورود ادمین' : session ? 'باشگاه مشتریان' : 'ورود / عضویت'}
          </p>
          <div className="flex items-center gap-1">
            {session && view !== 'admin-login' && (
              <button type="button" onClick={logout} className="p-2 rounded-full hover:bg-[#FFF7FA]" aria-label="خروج">
                <LogOut className="w-4 h-4 text-[#6C4F5E]" />
              </button>
            )}
            <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-[#FFF7FA]" aria-label="بستن">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {view === 'auth' && (
            <AuthForm
              onSuccess={(s) => {
                setSession(s);
                setView('dashboard');
              }}
              onAdminClick={() => setView('admin-login')}
            />
          )}
          {view === 'dashboard' && session && <UserDashboard session={session} onLogout={logout} />}
          {view === 'admin-login' && (
            <AdminLoginForm
              onBack={() => setView('auth')}
              onSuccess={() => {
                onClose();
                onAdminLogin?.();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function AuthForm({
  onSuccess,
  onAdminClick,
}: {
  onSuccess: (s: CustomerSession) => void;
  onAdminClick: () => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [refCode, setRefCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    const pending = getRefFromUrl() || getPendingReferral();
    if (pending) {
      setRefCode(pending);
      savePendingReferral(pending);
    }
    const s = getSession();
    if (s?.phone) setPhone(s.phone);
    if (s?.name) setName(s.name);
  }, []);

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
      const meRes = await fetch(`/api/referral/me?phone=${encodeURIComponent(phoneDigits)}`);
      const meData = await meRes.json();
      if (meData.success && meData.user) {
        const u = meData.user as ReferralUser;
        const session: CustomerSession = {
          phone: u.phone,
          referralCode: u.referralCode,
          name: u.name,
          points: u.points,
          discountPercent: u.discountPercent,
          status: u.status,
        };
        saveSession(session);
        clearPendingReferral();
        onSuccess(session);
        return;
      }

      if (!name.trim()) {
        setError('برای عضویت جدید، نام را وارد کنید');
        setLoading(false);
        return;
      }

      const regRes = await fetch('/api/referral/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phoneDigits,
          referralCode: refCode.trim() || undefined,
        }),
      });
      const regData = await regRes.json();
      if (!regData.success || !regData.user) {
        setError(regData.error || 'خطا در عضویت');
        return;
      }
      const u = regData.user as ReferralUser;
      const session: CustomerSession = {
        phone: u.phone,
        referralCode: u.referralCode,
        name: u.name,
        points: u.points,
        discountPercent: u.discountPercent,
        status: u.status,
      };
      saveSession(session);
      clearPendingReferral();
      setInfo(regData.message || 'عضویت ثبت شد');
      onSuccess(session);
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <p className="text-xs text-[#6C4F5E] mb-3 leading-relaxed">
        با موبایل وارد شوید. اگر عضو نیستید، با نام (+ کد معرف اختیاری) عضو می‌شوید. وارد کردن کد معرف معتبر =
        <strong> ۱٪ تخفیف مادام‌العمر</strong> برای شما (پس از تأیید ادمین).
      </p>
      <form onSubmit={submit} className="space-y-3">
        <input
          required
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="موبایل *"
          className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] text-sm bg-[#FFF7FA] dark:bg-[#190E16]"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="نام (برای عضویت جدید)"
          className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] text-sm bg-[#FFF7FA] dark:bg-[#190E16]"
        />
        <input
          value={refCode}
          onChange={(e) => setRefCode(e.target.value.toUpperCase())}
          placeholder="کد معرف (اختیاری) — ۱٪ تخفیف تشویقی"
          className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] text-sm font-mono bg-[#FFF7FA] dark:bg-[#190E16]"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        {info && <p className="text-xs text-emerald-600">{info}</p>}
        <button type="submit" disabled={loading} className="w-full h-12 rounded-xl bg-[#C62872] text-white text-sm font-bold disabled:opacity-60">
          {loading ? '…' : 'ورود / عضویت'}
        </button>
      </form>
      <button
        type="button"
        onClick={onAdminClick}
        className="mt-4 w-full h-10 rounded-xl border border-[#F1DBE4] text-xs font-medium text-[#6C4F5E] inline-flex items-center justify-center gap-1.5"
      >
        <Shield className="w-3.5 h-3.5" />
        ورود ادمین
      </button>
    </div>
  );
}

function AdminLoginForm({ onBack, onSuccess }: { onBack: () => void; onSuccess: () => void }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.adminLogin(password);
      if (res.token) setStoredAdminToken(res.token);
      onSuccess();
    } catch {
      setError('رمز نادرست یا خطا در ورود');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-xs text-[#6C4F5E]">رمز عبور پنل مدیریت را وارد کنید.</p>
      <input
        type="password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="رمز ادمین"
        className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] text-sm"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button type="submit" disabled={loading} className="w-full h-11 rounded-xl bg-[#2A1320] text-white text-sm font-bold">
        {loading ? '…' : 'ورود به پنل ادمین'}
      </button>
      <button type="button" onClick={onBack} className="w-full text-xs text-[#6C4F5E]">
        بازگشت
      </button>
    </form>
  );
}

function UserDashboard({ session, onLogout }: { session: CustomerSession; onLogout: () => void }) {
  const [user, setUser] = useState<ReferralUser | null>(null);
  const [promo, setPromo] = useState('');
  const [downline, setDownline] = useState<Array<{ name: string; phone: string; status: string; createdAt: string }>>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/referral/me?phone=${encodeURIComponent(session.phone)}`);
        const data = await res.json();
        if (data.success && data.user) {
          setUser(data.user);
          setPromo(data.promoPost || '');
          setDownline(data.downline || []);
          saveSession({
            phone: data.user.phone,
            referralCode: data.user.referralCode,
            name: data.user.name,
            points: data.user.points,
            discountPercent: data.user.discountPercent,
            status: data.user.status,
          });
        }
      } catch {
        /* ignore */
      }
    })();
  }, [session.phone]);

  const link =
    user && typeof window !== 'undefined' ? buildReferralLink(window.location.origin, user.referralCode) : '';

  const statusLabel =
    user?.status === 'pending' ? 'در انتظار تأیید ادمین' : user?.status === 'blocked' ? 'مسدود' : 'فعال';

  return (
    <div className="space-y-4">
      <div>
        <p className="text-base font-bold text-[#2A1320] dark:text-white">سلام {session.name}</p>
        <p className="text-xs text-[#6C4F5E] mt-0.5">وضعیت عضویت: {statusLabel}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[#F1DBE4] p-3 text-center">
          <p className="text-[10px] text-[#6C4F5E]">اعضای زیرمجموعه</p>
          <p className="text-xl font-bold text-[#C62872]">{user?.points ?? session.points ?? 0}</p>
        </div>
        <div className="rounded-xl border border-[#F1DBE4] p-3 text-center">
          <p className="text-[10px] text-[#6C4F5E]">تخفیف مادام‌العمر</p>
          <p className="text-xl font-bold text-[#C62872]">{user?.discountPercent ?? session.discountPercent ?? 0}٪</p>
        </div>
      </div>

      {(user?.pendingDiscountPercent || 0) > 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
          {user?.pendingDiscountPercent}٪ تخفیف در انتظار تأیید ادمین است.
        </p>
      )}

      <div>
        <p className="text-xs text-[#6C4F5E] mb-1">کد معرف شما</p>
        <p className="font-mono font-bold text-[#C62872] text-lg">{user?.referralCode || session.referralCode}</p>
        <p className="text-[11px] break-all font-mono mt-1 bg-[#FFF7FA] dark:bg-[#190E16] p-2 rounded-lg">{link}</p>
      </div>

      <div>
        <p className="text-xs font-semibold mb-1">پیام تبلیغاتی شما</p>
        <textarea readOnly value={promo} rows={6} className="w-full text-sm border border-[#F1DBE4] rounded-xl p-3 font-mono bg-[#FFF7FA] dark:bg-[#190E16]" />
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

      <div>
        <p className="text-xs font-semibold mb-2">اعضای معرفی‌شده توسط شما</p>
        {downline.length === 0 ? (
          <p className="text-xs text-[#9A7A88]">هنوز کسی با کد شما عضو نشده است.</p>
        ) : (
          <ul className="space-y-1.5 max-h-40 overflow-y-auto">
            {downline.map((d, i) => (
              <li key={i} className="text-xs flex justify-between gap-2 border-b border-[#F1DBE4] py-1.5">
                <span>{d.name}</span>
                <span className="text-[#6C4F5E]">
                  {d.status === 'pending' ? 'در انتظار' : d.status === 'active' ? 'فعال' : d.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-[11px] text-[#9A7A88] leading-relaxed">
        سفارش‌های واتساپی شما از طریق «پیگیری سفارش» با کد رهگیری قابل مشاهده است. تخفیف باشگاه پس از تأیید ادمین روی
        سفارش‌های بعدی قابل اعلام به مشاور فروش است.
      </p>

      <button type="button" onClick={onLogout} className="w-full h-10 text-sm text-[#6C4F5E] border border-[#F1DBE4] rounded-xl">
        خروج از حساب
      </button>
    </div>
  );
}

export default CustomerAuthModal;

/**
 * ورود / ثبت‌نام یکپارچه باشگاه مشتریان
 * - شماره جدید + نام → ثبت‌نام (کد معرف اختیاری)
 * - شماره قبلی → ورود
 */
import { FormEvent, useEffect, useState } from 'react';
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
  type CustomerSession,
} from '../utils/referral';
import type { ReferralUser } from '../types-referral';

export type AuthView = 'auth' | 'dashboard' | 'profile';

interface Props {
  open: boolean;
  onClose: () => void;
  initialView?: AuthView;
}

export function CustomerAuthModal({ open, onClose, initialView = 'auth' }: Props) {
  const [view, setView] = useState<AuthView>(initialView);
  const [session, setSession] = useState<CustomerSession | null>(null);

  useEffect(() => {
    if (!open) return;
    const s = getSession();
    setSession(s);
    if (initialView === 'auth') {
      setView(s ? 'dashboard' : 'auth');
    } else {
      setView(initialView);
    }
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
      aria-label="ورود به باشگاه مشتریان"
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-white dark:bg-[#1E111A] rounded-t-2xl sm:rounded-2xl shadow-2xl"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 border-b border-[#F1DBE4] dark:border-[#3A2233] bg-white/95 dark:bg-[#1E111A]/95">
          <div className="flex gap-1.5 flex-wrap">
            <TabBtn active={view === 'auth'} onClick={() => setView('auth')} label="ورود / ثبت‌نام" />
            <TabBtn active={view === 'dashboard'} onClick={() => setView(session ? 'dashboard' : 'auth')} label="کد و پست من" />
            <TabBtn active={view === 'profile'} onClick={() => setView(session ? 'profile' : 'auth')} label="پروفایل" />
          </div>
          <div className="flex items-center gap-1">
            {session && (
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
            />
          )}
          {view === 'dashboard' && session && <Dashboard session={session} />}
          {view === 'profile' && session && (
            <Profile
              session={session}
              onSave={(s) => {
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

function TabBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-[11px] sm:text-xs px-2.5 py-1.5 rounded-full font-semibold ${
        active ? 'bg-[#C62872] text-white' : 'bg-[#FFF7FA] dark:bg-[#2A1520] text-[#2A1320] dark:text-white'
      }`}
    >
      {label}
    </button>
  );
}

function AuthForm({ onSuccess }: { onSuccess: (s: CustomerSession) => void }) {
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
      // ۱) اگر کاربر وجود دارد → ورود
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
        };
        saveSession(session);
        clearPendingReferral();
        setInfo('ورود موفق');
        onSuccess(session);
        return;
      }

      // ۲) کاربر جدید → ثبت‌نام (نام الزامی برای عضو جدید)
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
        setError(regData.error || 'خطا در ثبت‌نام');
        return;
      }
      const u = regData.user as ReferralUser;
      const session: CustomerSession = {
        phone: u.phone,
        referralCode: u.referralCode,
        name: u.name,
        points: u.points,
        discountPercent: u.discountPercent,
      };
      saveSession(session);
      clearPendingReferral();
      setInfo(regData.message || 'عضویت انجام شد');
      onSuccess(session);
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h3 className="text-base font-bold text-[#2A1320] dark:text-white mb-1">ورود به باشگاه مشتریان</h3>
      <p className="text-xs text-[#6C4F5E] dark:text-[#C0B1B8] mb-4 leading-relaxed">
        شماره موبایل خود را وارد کنید. اگر قبلاً عضو شده‌اید وارد می‌شوید؛ در غیر این صورت با نام (و در صورت تمایل کد
        معرف) عضو جدید می‌شوید و کد اختصاصی می‌گیرید.
      </p>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="text-[11px] text-[#6C4F5E]">موبایل *</label>
          <input
            required
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="09xxxxxxxxx"
            className="mt-1 w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-[#FFF7FA] dark:bg-[#190E16] text-sm"
          />
        </div>
        <div>
          <label className="text-[11px] text-[#6C4F5E]">نام (برای عضویت جدید)</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="نام شما"
            className="mt-1 w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-[#FFF7FA] dark:bg-[#190E16] text-sm"
          />
        </div>
        <div>
          <label className="text-[11px] text-[#6C4F5E]">کد معرف (اختیاری)</label>
          <input
            value={refCode}
            onChange={(e) => setRefCode(e.target.value.toUpperCase())}
            placeholder="مثلاً BB-XXXXXX"
            className="mt-1 w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-[#FFF7FA] dark:bg-[#190E16] text-sm font-mono"
          />
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        {info && <p className="text-xs text-emerald-600">{info}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-[#C62872] text-white text-sm font-bold disabled:opacity-60"
        >
          {loading ? 'لطفاً صبر کنید…' : 'ورود / عضویت'}
        </button>
      </form>
    </div>
  );
}

function Dashboard({ session }: { session: CustomerSession }) {
  const [user, setUser] = useState<ReferralUser | null>(null);
  const [promo, setPromo] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/referral/me?phone=${encodeURIComponent(session.phone)}`);
        const data = await res.json();
        if (data.success && data.user) {
          setUser(data.user);
          setPromo(data.promoPost || '');
        }
      } catch {
        /* ignore */
      }
    })();
  }, [session.phone]);

  const link =
    user && typeof window !== 'undefined' ? buildReferralLink(window.location.origin, user.referralCode) : '';

  return (
    <div className="space-y-3">
      <h3 className="text-base font-bold text-[#2A1320] dark:text-white">سلام {session.name}</h3>
      <p className="text-xs text-[#6C4F5E] leading-relaxed">
        با اشتراک‌گذاری لینک یا پیام زیر، هر عضویت موفق با کد شما = <strong>۱٪ تخفیف</strong> بیشتر برای شما.
      </p>
      {user && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[#F1DBE4] p-3 text-center">
              <p className="text-[10px] text-[#6C4F5E]">معرفی موفق</p>
              <p className="text-xl font-bold text-[#C62872]">{user.points}</p>
            </div>
            <div className="rounded-xl border border-[#F1DBE4] p-3 text-center">
              <p className="text-[10px] text-[#6C4F5E]">تخفیف شما</p>
              <p className="text-xl font-bold text-[#C62872]">{user.discountPercent}٪</p>
            </div>
          </div>
          <p className="text-sm">
            کد شما: <strong className="font-mono text-[#C62872]">{user.referralCode}</strong>
          </p>
          <p className="text-[11px] break-all font-mono bg-[#FFF7FA] dark:bg-[#190E16] p-2 rounded-lg">{link}</p>
          <textarea
            readOnly
            value={promo}
            rows={7}
            className="w-full text-sm border border-[#F1DBE4] rounded-xl p-3 font-mono bg-[#FFF7FA] dark:bg-[#190E16]"
          />
          <button
            type="button"
            className="w-full h-11 rounded-xl bg-[#C62872] text-white text-sm font-bold"
            onClick={async () => {
              await navigator.clipboard.writeText(promo || link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? 'کپی شد ✓' : 'کپی پیام تبلیغاتی'}
          </button>
        </>
      )}
    </div>
  );
}

function Profile({
  session,
  onSave,
  onLogout,
}: {
  session: CustomerSession;
  onSave: (s: CustomerSession) => void;
  onLogout: () => void;
}) {
  const [name, setName] = useState(session.name);
  const [phone, setPhone] = useState(session.phone);

  return (
    <div className="space-y-3">
      <h3 className="text-base font-bold">پروفایل</h3>
      <p className="text-xs text-[#6C4F5E]">برای پر شدن سریع‌تر فرم‌ها روی این دستگاه ذخیره می‌شود.</p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] text-sm"
        placeholder="نام"
      />
      <input
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] text-sm"
        placeholder="موبایل"
      />
      <button
        type="button"
        className="w-full h-11 rounded-xl bg-[#C62872] text-white text-sm font-bold"
        onClick={() => onSave({ ...session, name: name.trim() || session.name, phone: phone.trim() || session.phone })}
      >
        ذخیره
      </button>
      <button type="button" onClick={onLogout} className="w-full h-10 text-sm text-[#6C4F5E]">
        خروج
      </button>
    </div>
  );
}

export default CustomerAuthModal;

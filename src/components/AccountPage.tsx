/**
 * صفحه مستقل حساب من / باشگاه مشتریان — مسیر /account
 */
import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, Copy, LogOut, Share2 } from 'lucide-react';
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

export function AccountPage({ onBack, onSessionChange }: Props) {
  const [session, setSession] = useState<CustomerSession | null>(() => getSession());
  const [mode, setMode] = useState<'auth' | 'dashboard'>(() => (getSession() ? 'dashboard' : 'auth'));

  useEffect(() => {
    onSessionChange?.(session);
  }, [session, onSessionChange]);

  const logout = () => {
    clearSession();
    setSession(null);
    setMode('auth');
    onSessionChange?.(null);
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-6 sm:py-10" dir="rtl">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1 text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-berry)] mb-4"
      >
        <ArrowRight className="w-4 h-4" />
        بازگشت به فروشگاه
      </button>

      <h1 className="text-xl sm:text-2xl font-bold text-[var(--color-ink)] mb-1">حساب من</h1>
      <p className="text-xs text-[var(--color-ink-muted)] mb-6 leading-relaxed">
        باشگاه مشتریان باربی‌باش — کد معرف، تخفیف مادام‌العمر و پیام تبلیغاتی شما
      </p>

      {mode === 'auth' && (
        <AuthBlock
          onSuccess={(s) => {
            setSession(s);
            setMode('dashboard');
          }}
        />
      )}
      {mode === 'dashboard' && session && (
        <DashboardBlock session={session} onLogout={logout} onRefresh={setSession} />
      )}
    </div>
  );
}

function AuthBlock({ onSuccess }: { onSuccess: (s: CustomerSession) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [refCode, setRefCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    const p = getRefFromUrl() || getPendingReferral();
    if (p) {
      setRefCode(p);
      savePendingReferral(p);
    }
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
        const s: CustomerSession = {
          phone: u.phone,
          referralCode: u.referralCode,
          name: u.name,
          points: u.points,
          discountPercent: u.discountPercent,
          status: u.status,
        };
        saveSession(s);
        clearPendingReferral();
        onSuccess(s);
        return;
      }
      if (!name.trim()) {
        setError('برای عضویت جدید نام را وارد کنید');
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
      const s: CustomerSession = {
        phone: u.phone,
        referralCode: u.referralCode,
        name: u.name,
        points: u.points,
        discountPercent: u.discountPercent,
        status: u.status,
      };
      saveSession(s);
      clearPendingReferral();
      setInfo(regData.message || 'ثبت شد');
      onSuccess(s);
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-5 space-y-4">
      <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
        با موبایل وارد شوید. عضو جدید: نام + در صورت تمایل کد معرف. وارد کردن کد معتبر =
        <strong> ۱٪ تخفیف مادام‌العمر</strong> برای شما (پس از تأیید فروشگاه) و ۱٪ برای معرف.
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

function DashboardBlock({
  session,
  onLogout,
  onRefresh,
}: {
  session: CustomerSession;
  onLogout: () => void;
  onRefresh: (s: CustomerSession) => void;
}) {
  const [user, setUser] = useState<ReferralUser | null>(null);
  const [promo, setPromo] = useState('');
  const [downline, setDownline] = useState<Array<{ name: string; phone: string; status: string }>>([]);
  const [copied, setCopied] = useState(false);
  const maxPct = 30;
  const progress = Math.min(100, ((user?.discountPercent || session.discountPercent || 0) / maxPct) * 100);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/referral/me?phone=${encodeURIComponent(session.phone)}`);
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
          onRefresh(s);
        }
      } catch {
        /* ignore */
      }
    })();
  }, [session.phone, onRefresh]);

  const code = user?.referralCode || session.referralCode;
  const link = typeof window !== 'undefined' ? buildReferralLink(window.location.origin, code) : '';
  const statusLabel =
    user?.status === 'pending' || session.status === 'pending'
      ? 'در انتظار تأیید فروشگاه'
      : user?.status === 'blocked'
        ? 'مسدود'
        : 'فعال';

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-bold text-[var(--color-ink)]">سلام {session.name}</p>
            <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">وضعیت: {statusLabel}</p>
          </div>
          <button type="button" onClick={onLogout} className="text-xs inline-flex items-center gap-1 text-[var(--color-ink-muted)]">
            <LogOut className="w-3.5 h-3.5" />
            خروج
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-4">
          <div className="rounded-xl bg-[var(--color-canvas)] p-3 text-center">
            <p className="text-[10px] text-[var(--color-ink-muted)]">زیرمجموعه</p>
            <p className="text-xl font-bold text-[var(--color-berry)]">
              {toPersianDigits(user?.points ?? session.points ?? 0)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--color-canvas)] p-3 text-center">
            <p className="text-[10px] text-[var(--color-ink-muted)]">تخفیف مادام‌العمر</p>
            <p className="text-xl font-bold text-[var(--color-berry)]">
              {toPersianDigits(user?.discountPercent ?? session.discountPercent ?? 0)}٪
            </p>
          </div>
        </div>

        <div className="mt-3">
          <div className="flex justify-between text-[10px] text-[var(--color-ink-muted)] mb-1">
            <span>پیشرفت تا سقف {toPersianDigits(maxPct)}٪</span>
            <span>{toPersianDigits(Math.round(progress))}٪</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--color-line)] overflow-hidden">
            <div className="h-full bg-[var(--color-berry)] rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {(user?.pendingDiscountPercent || 0) > 0 && (
          <p className="mt-3 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
            {toPersianDigits(user!.pendingDiscountPercent!)}٪ در انتظار تأیید فروشگاه
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-5 space-y-2">
        <p className="text-xs text-[var(--color-ink-muted)]">کد معرف شما</p>
        <p className="font-mono text-lg font-bold text-[var(--color-berry)]">{code}</p>
        <p className="text-[11px] break-all font-mono bg-[var(--color-canvas)] p-2 rounded-lg">{link}</p>
        <div className="flex gap-2 pt-1">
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
          rows={6}
          className="w-full mt-2 text-sm border border-[var(--color-line)] rounded-xl p-3 font-mono bg-[var(--color-canvas)]"
        />
      </div>

      <div className="rounded-2xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-5">
        <p className="text-sm font-bold mb-2">اعضای معرفی‌شده</p>
        {downline.length === 0 ? (
          <p className="text-xs text-[var(--color-ink-muted)]">هنوز کسی با کد شما عضو نشده.</p>
        ) : (
          <ul className="space-y-2">
            {downline.map((d, i) => (
              <li key={i} className="text-xs flex justify-between border-b border-[var(--color-line)] py-1.5">
                <span>{d.name}</span>
                <span className="text-[var(--color-ink-muted)]">
                  {d.status === 'pending' ? 'در انتظار' : d.status === 'active' ? 'فعال' : d.status}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[11px] text-[var(--color-ink-muted)] mt-3 leading-relaxed">
          تخفیف باشگاه روی سفارش واتساپ به‌صورت خودکار در متن سفارش درج می‌شود (پس از فعال شدن حساب).
        </p>
      </div>
    </div>
  );
}

export default AccountPage;

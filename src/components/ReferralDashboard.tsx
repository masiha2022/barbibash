/**
 * داشبورد معرف: امتیاز، تخفیف، لینک و پست
 */
import { useEffect, useState } from 'react';
import { buildReferralLink, getLocalReferralUser } from '../utils/referral';
import type { ReferralUser } from '../types-referral';

interface Props {
  onClose?: () => void;
}

export function ReferralDashboard({ onClose }: Props) {
  const [phone, setPhone] = useState('');
  const [user, setUser] = useState<ReferralUser | null>(null);
  const [promoPost, setPromoPost] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const local = getLocalReferralUser();
    if (local?.phone) {
      setPhone(local.phone);
      void load(local.phone);
    }
  }, []);

  async function load(p: string) {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/referral/me?phone=${encodeURIComponent(p.replace(/\D/g, ''))}`);
      const data = await res.json();
      if (!data.success || !data.user) {
        setError(data.error || 'کاربر یافت نشد');
        setUser(null);
        return;
      }
      setUser(data.user);
      setPromoPost(data.promoPost || '');
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  const link =
    user && typeof window !== 'undefined'
      ? buildReferralLink(window.location.origin, user.referralCode)
      : '';

  return (
    <div className="bg-white dark:bg-[#1E111A] rounded-2xl p-5 sm:p-6 border border-[#F1DBE4] dark:border-[#3A2233] max-w-md w-full" dir="rtl">
      <h3 className="text-lg font-bold text-[#2A1320] dark:text-white mb-3">داشبورد معرف</h3>

      {!user && (
        <div className="space-y-3">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="شماره موبایل ثبت‌نام‌شده"
            className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#190E16] text-sm"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => load(phone)}
            className="w-full h-11 rounded-xl bg-[#C62872] text-white text-sm font-semibold"
          >
            {loading ? '...' : 'مشاهده وضعیت'}
          </button>
        </div>
      )}

      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}

      {user && (
        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#FFF0F5] dark:bg-[#2A1520] p-3 text-center">
              <p className="text-[10px] text-[#6C4F5E]">معرفی موفق</p>
              <p className="text-xl font-bold text-[#C62872]">{user.points}</p>
            </div>
            <div className="rounded-xl bg-[#FFF0F5] dark:bg-[#2A1520] p-3 text-center">
              <p className="text-[10px] text-[#6C4F5E]">تخفیف شما</p>
              <p className="text-xl font-bold text-[#C62872]">{user.discountPercent}٪</p>
            </div>
          </div>

          <div>
            <p className="text-xs text-[#6C4F5E] mb-1">کد معرف</p>
            <p className="font-mono font-bold text-[#2A1320] dark:text-white">{user.referralCode}</p>
          </div>

          <div>
            <p className="text-xs text-[#6C4F5E] mb-1">لینک اختصاصی</p>
            <p className="text-xs break-all font-mono bg-[#FFF7FA] dark:bg-[#190E16] p-2 rounded-lg">{link}</p>
          </div>

          <div>
            <p className="text-xs font-semibold mb-1">پست تبلیغاتی</p>
            <textarea
              readOnly
              value={promoPost}
              rows={7}
              className="w-full text-sm bg-[#FFF7FA] dark:bg-[#190E16] border border-[#F1DBE4] dark:border-[#3A2233] rounded-xl p-3 font-mono"
            />
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(promoPost || link);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="mt-2 w-full py-2.5 rounded-xl border border-[#C62872] text-[#C62872] text-sm font-semibold"
            >
              {copied ? 'کپی شد ✓' : 'کپی پست'}
            </button>
          </div>
        </div>
      )}

      {onClose && (
        <button type="button" onClick={onClose} className="mt-4 w-full py-2 text-sm text-[#6C4F5E]">
          بستن
        </button>
      )}
    </div>
  );
}

export default ReferralDashboard;

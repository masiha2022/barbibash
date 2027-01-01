/**
 * فرم ثبت‌نام رفرال + نمایش پست تبلیغاتی پس از موفقیت
 */
import { useEffect, useState, FormEvent } from 'react';
import {
  clearPendingReferral,
  getPendingReferral,
  getRefFromUrl,
  saveLocalReferralUser,
  savePendingReferral,
} from '../utils/referral';
import type { ReferralUser } from '../types-referral';

interface Props {
  onSuccess?: (data: { user: ReferralUser; promoPost: string }) => void;
  onClose?: () => void;
}

export function ReferralRegister({ onSuccess, onClose }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refCode, setRefCode] = useState<string | null>(null);
  const [result, setResult] = useState<{ user: ReferralUser; promoPost: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fromUrl = getRefFromUrl();
    if (fromUrl) {
      setRefCode(fromUrl);
      savePendingReferral(fromUrl);
    } else {
      setRefCode(getPendingReferral());
    }
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/referral/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          referralCode: refCode || undefined,
        }),
      });
      const data = await res.json();
      if (!data.success || !data.user) {
        setError(data.error || 'خطا در ثبت‌نام');
        return;
      }
      clearPendingReferral();
      saveLocalReferralUser({
        phone: data.user.phone,
        referralCode: data.user.referralCode,
        name: data.user.name,
      });
      const payload = { user: data.user as ReferralUser, promoPost: String(data.promoPost || '') };
      setResult(payload);
      onSuccess?.(payload);
    } catch {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="bg-white dark:bg-[#1E111A] rounded-2xl p-5 sm:p-6 border border-[#F1DBE4] dark:border-[#3A2233] max-w-md w-full" dir="rtl">
        <div className="text-center mb-4">
          <div className="text-4xl mb-2">🎉</div>
          <h3 className="text-lg font-bold text-[#C62872]">ثبت‌نام موفق</h3>
          <p className="text-sm text-[#6C4F5E] dark:text-[#C0B1B8] mt-1">کد معرف اختصاصی شما</p>
          <div className="mt-2 inline-block bg-[#FFF0F5] dark:bg-[#2A1520] text-[#C62872] font-mono text-lg px-4 py-2 rounded-xl font-bold">
            {result.user.referralCode}
          </div>
          <p className="text-xs text-[#6C4F5E] mt-2">
            تخفیف فعلی: {result.user.discountPercent}٪ (هر معرفی موفق = ۱٪)
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold mb-2 text-[#2A1320] dark:text-white">پست آماده برای اشتراک‌گذاری</p>
          <textarea
            readOnly
            value={result.promoPost}
            rows={8}
            className="w-full text-sm bg-[#FFF7FA] dark:bg-[#190E16] border border-[#F1DBE4] dark:border-[#3A2233] rounded-xl p-3 font-mono leading-relaxed"
            onClick={(e) => (e.target as HTMLTextAreaElement).select()}
          />
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(result.promoPost);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="mt-2 w-full py-3 rounded-xl bg-[#C62872] text-white text-sm font-semibold"
          >
            {copied ? 'کپی شد ✓' : 'کپی پست تبلیغاتی'}
          </button>
          {onClose && (
            <button type="button" onClick={onClose} className="mt-2 w-full py-2 text-sm text-[#6C4F5E]">
              بستن
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1E111A] rounded-2xl p-5 sm:p-6 border border-[#F1DBE4] dark:border-[#3A2233] max-w-md w-full" dir="rtl">
      <h3 className="text-lg font-bold text-[#2A1320] dark:text-white mb-1">عضویت در باشگاه معرف‌ها</h3>
      <p className="text-xs text-[#6C4F5E] dark:text-[#C0B1B8] mb-4">
        ثبت‌نام کنید، کد اختصاصی بگیرید و با هر معرفی موفق ۱٪ تخفیف بگیرید.
      </p>

      {refCode && (
        <div className="mb-3 text-xs bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 rounded-lg px-3 py-2">
          کد معرف شناسایی‌شده: <strong className="font-mono">{refCode}</strong>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-medium mb-1 text-[#6C4F5E]">نام</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#190E16] text-sm"
            placeholder="نام شما"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1 text-[#6C4F5E]">شماره موبایل</label>
          <input
            required
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full h-11 px-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] bg-white dark:bg-[#190E16] text-sm"
            placeholder="09xxxxxxxxx"
          />
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-xl bg-[#C62872] text-white text-sm font-semibold disabled:opacity-60"
        >
          {loading ? 'در حال ثبت...' : 'ثبت‌نام و دریافت کد معرف'}
        </button>
      </form>
      {onClose && (
        <button type="button" onClick={onClose} className="mt-3 w-full py-2 text-sm text-[#6C4F5E]">
          انصراف
        </button>
      )}
    </div>
  );
}

export default ReferralRegister;

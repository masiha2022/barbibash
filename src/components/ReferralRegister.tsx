import React, { useState, useEffect } from 'react';
import { getRefFromUrl, savePendingReferral, getPendingReferral, clearPendingReferral } from '../utils/referral';

interface Props {
  onSuccess?: (data: { user: any; promoPost: string }) => void;
  apiBase?: string;
}

export function ReferralRegister({ onSuccess, apiBase = '' }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refCode, setRefCode] = useState<string | null>(null);
  const [result, setResult] = useState<{ user: any; promoPost: string } | null>(null);

  useEffect(() => {
    const fromUrl = getRefFromUrl();
    if (fromUrl) {
      setRefCode(fromUrl);
      savePendingReferral(fromUrl);
    } else {
      setRefCode(getPendingReferral());
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${apiBase}/api/referral/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          referralCode: refCode || undefined,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error || 'خطا در ثبت‌نام');
        return;
      }

      clearPendingReferral();
      setResult({ user: data.user, promoPost: data.promoPost });
      onSuccess?.({ user: data.user, promoPost: data.promoPost });
    } catch (err) {
      setError('خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 shadow-lg border border-emerald-200 dark:border-emerald-800">
        <div className="text-center mb-4">
          <div className="text-4xl mb-2">🎉</div>
          <h3 className="text-xl font-bold text-emerald-700 dark:text-emerald-400">ثبت‌نام موفق!</h3>
          <p className="text-sm text-zinc-500 mt-1">کد معرف اختصاصی شما:</p>
          <div className="mt-2 inline-block bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 font-mono text-lg px-4 py-2 rounded-xl">
            {result.user.referralCode}
          </div>
        </div>

        <div className="mt-6">
          <p className="text-sm font-medium mb-2">پست تبلیغاتی آماده شما:</p>
          <textarea
            readOnly
            value={result.promoPost}
            rows={8}
            className="w-full text-sm bg-zinc-50 dark:bg-zinc-800 border rounded-xl p-3 font-mono leading-relaxed"
            onClick={(e) => (e.target as HTMLTextAreaElement).select()}
          />
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(result.promoPost);
              alert('پست کپی شد!');
            }}
            className="mt-3 w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl font-medium transition"
          >
            کپی کردن پست
          </button>
        </div>

        <div className="mt-4 text-center text-sm text-zinc-500">
          تخفیف فعلی شما: <strong>{result.user.discountPercent}٪</strong>
          {result.user.points > 0 && ` (${result.user.points} معرف موفق)`}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 shadow-lg border border-zinc-200 dark:border-zinc-700">
      <h3 className="text-lg font-bold mb-1">ثبت‌نام در باشگاه معرف‌ها</h3>
      <p className="text-sm text-zinc-500 mb-4">
        با معرفی دوستان، به ازای هر نفر <strong>۱٪ تخفیف</strong> بگیرید.
      </p>

      {refCode && (
        <div className="mb-4 text-sm bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 px-3 py-2 rounded-lg">
          شما با کد معرف <strong>{refCode}</strong> وارد شده‌اید.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">نام و نام خانوادگی</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border rounded-xl px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800 focus:ring-2 focus:ring-emerald-500 outline-none"
            placeholder="مثال: سارا محمدی"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">شماره موبایل</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full border rounded-xl px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800 focus:ring-2 focus:ring-emerald-500 outline-none"
            placeholder="09xxxxxxxxx"
            dir="ltr"
          />
        </div>

        {error && (
          <div className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white py-3 rounded-xl font-medium transition"
        >
          {loading ? 'در حال ثبت‌نام...' : 'ثبت‌نام و دریافت کد معرف'}
        </button>
      </form>
    </div>
  );
}

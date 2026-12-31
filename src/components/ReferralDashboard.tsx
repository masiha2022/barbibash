import React, { useState } from 'react';

interface Props {
  apiBase?: string;
}

export function ReferralDashboard({ apiBase = '' }: Props) {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ user: any; promoPost: string } | null>(null);
  const [error, setError] = useState('');

  async function load() {
    if (!phone.trim()) return;
    setLoading(true);
    setError('');
    setData(null);

    try {
      const res = await fetch(
        `${apiBase}/api/referral/me?phone=${encodeURIComponent(phone.trim())}`
      );
      const json = await res.json();
      if (!json.success) {
        setError(json.error || 'یافت نشد');
        return;
      }
      setData({ user: json.user, promoPost: json.promoPost });
    } catch {
      setError('خطا در ارتباط');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 shadow-lg border border-zinc-200 dark:border-zinc-700">
      <h3 className="text-lg font-bold mb-4">مشاهده وضعیت معرف من</h3>

      <div className="flex gap-2 mb-4">
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="شماره موبایل ثبت‌نام‌شده"
          className="flex-1 border rounded-xl px-3 py-2.5 bg-zinc-50 dark:bg-zinc-800 outline-none focus:ring-2 focus:ring-emerald-500"
          dir="ltr"
        />
        <button
          onClick={load}
          disabled={loading}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 rounded-xl font-medium disabled:opacity-60"
        >
          {loading ? '...' : 'مشاهده'}
        </button>
      </div>

      {error && (
        <div className="text-sm text-red-600 mb-3">{error}</div>
      )}

      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3">
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {data.user.points}
              </div>
              <div className="text-xs text-zinc-500">معرف موفق</div>
            </div>
            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3">
              <div className="text-2xl font-bold text-amber-700 dark:text-amber-400">
                {data.user.discountPercent}٪
              </div>
              <div className="text-xs text-zinc-500">تخفیف شما</div>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium mb-1">کد معرف شما:</p>
            <div className="font-mono text-lg bg-zinc-100 dark:bg-zinc-800 px-3 py-2 rounded-xl inline-block">
              {data.user.referralCode}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium mb-1">پست آماده برای اشتراک‌گذاری:</p>
            <textarea
              readOnly
              value={data.promoPost}
              rows={7}
              className="w-full text-sm bg-zinc-50 dark:bg-zinc-800 border rounded-xl p-3 font-mono"
              onClick={(e) => (e.target as HTMLTextAreaElement).select()}
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(data.promoPost);
                alert('کپی شد');
              }}
              className="mt-2 w-full border border-emerald-600 text-emerald-700 dark:text-emerald-400 py-2 rounded-xl text-sm font-medium"
            >
              کپی پست
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

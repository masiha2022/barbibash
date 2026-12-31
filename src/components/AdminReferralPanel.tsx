/**
 * ادمین: باشگاه مشتریان — تنظیمات طرح + بانک اعضا
 */
import { useCallback, useEffect, useState } from 'react';
import type { ReferralSettings, ReferralUser } from '../types-referral';
import { DEFAULT_REFERRAL_SETTINGS } from '../types-referral';

export function AdminReferralPanel() {
  const [settings, setSettings] = useState<ReferralSettings>(DEFAULT_REFERRAL_SETTINGS);
  const [users, setUsers] = useState<ReferralUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, uRes] = await Promise.all([
        fetch('/api/referral/settings'),
        fetch('/api/referral/admin/users'),
      ]);
      const sData = await sRes.json();
      const uData = await uRes.json();
      if (sData.settings) setSettings({ ...DEFAULT_REFERRAL_SETTINGS, ...sData.settings });
      if (uData.users) setUsers(uData.users);
    } catch {
      setMsg('خطا در بارگذاری باشگاه مشتریان');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveSettings() {
    setSaving(true);
    setMsg('');
    try {
      const res = await fetch('/api/referral/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (data.success) {
        setMsg('تنظیمات ذخیره شد');
        if (data.settings) setSettings({ ...DEFAULT_REFERRAL_SETTINGS, ...data.settings });
      } else setMsg(data.error || 'خطا');
    } catch {
      setMsg('خطا در ذخیره');
    } finally {
      setSaving(false);
    }
  }

  const filtered = users.filter((u) => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (
      u.name.toLowerCase().includes(s) ||
      u.phone.includes(s) ||
      u.referralCode.toLowerCase().includes(s) ||
      (u.referredBy || '').toLowerCase().includes(s)
    );
  });

  if (loading) {
    return <p className="text-sm text-[var(--color-ink-muted)] p-4">در حال بارگذاری باشگاه مشتریان…</p>;
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h2 className="text-lg font-bold text-[var(--color-ink)]">باشگاه مشتریان</h2>
        <p className="text-xs text-[var(--color-ink-muted)] mt-1">
          مدیریت اعضا، کدهای معرف، درصد تخفیف و متن پیام تبلیغاتی
        </p>
      </div>

      {msg && <p className="text-xs text-[var(--color-berry)]">{msg}</p>}

      <section className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4 space-y-3">
        <h3 className="text-sm font-bold">تنظیمات طرح معرفی</h3>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
          />
          طرح فعال است
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] text-[var(--color-ink-muted)]">٪ تخفیف به ازای هر نفر</label>
            <input
              type="number"
              min={1}
              max={20}
              value={settings.percentPerReferral}
              onChange={(e) => setSettings((s) => ({ ...s, percentPerReferral: Number(e.target.value) || 1 }))}
              className="w-full h-10 px-2 rounded-lg border border-[var(--color-line)] text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] text-[var(--color-ink-muted)]">سقف تخفیف ٪</label>
            <input
              type="number"
              min={1}
              max={100}
              value={settings.maxDiscountPercent}
              onChange={(e) => setSettings((s) => ({ ...s, maxDiscountPercent: Number(e.target.value) || 30 }))}
              className="w-full h-10 px-2 rounded-lg border border-[var(--color-line)] text-sm"
            />
          </div>
        </div>
        <div>
          <label className="text-[11px] text-[var(--color-ink-muted)]">
            متن پیام تبلیغاتی ({'{{link}}'} و {'{{code}}'})
          </label>
          <textarea
            rows={8}
            value={settings.promoPostTemplate}
            onChange={(e) => setSettings((s) => ({ ...s, promoPostTemplate: e.target.value }))}
            className="w-full mt-1 px-3 py-2 rounded-lg border border-[var(--color-line)] text-sm font-mono"
          />
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void saveSettings()}
          className="px-4 py-2 rounded-lg bg-[var(--color-berry)] text-white text-sm font-semibold disabled:opacity-60"
        >
          {saving ? '...' : 'ذخیره تنظیمات'}
        </button>
      </section>

      <section className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold">بانک اعضا ({users.length})</h3>
          <div className="flex gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جستجو نام / موبایل / کد"
              className="h-9 px-2 rounded-lg border border-[var(--color-line)] text-xs w-44"
            />
            <button type="button" onClick={() => void load()} className="text-xs text-[var(--color-berry)] px-2">
              بروزرسانی
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-[var(--color-ink-muted)]">
                <th className="py-2 px-1">نام</th>
                <th className="py-2 px-1">موبایل</th>
                <th className="py-2 px-1">کد</th>
                <th className="py-2 px-1">معرف</th>
                <th className="py-2 px-1">امتیاز</th>
                <th className="py-2 px-1">تخفیف</th>
                <th className="py-2 px-1">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-b border-[var(--color-line)]/60">
                  <td className="py-2 px-1">{u.name}</td>
                  <td className="py-2 px-1 font-mono">{u.phone}</td>
                  <td className="py-2 px-1 font-mono text-[var(--color-berry)]">{u.referralCode}</td>
                  <td className="py-2 px-1 font-mono">{u.referredBy || '—'}</td>
                  <td className="py-2 px-1">{u.points}</td>
                  <td className="py-2 px-1">{u.discountPercent}٪</td>
                  <td className="py-2 px-1">{u.status === 'active' ? 'فعال' : 'مسدود'}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[var(--color-ink-muted)]">
                    عضوی یافت نشد
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default AdminReferralPanel;

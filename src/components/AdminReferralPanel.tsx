import { useCallback, useEffect, useState } from 'react';
import type { ReferralSettings, ReferralUser } from '../types-referral';
import { DEFAULT_REFERRAL_SETTINGS } from '../types-referral';
import { getStoredAdminToken } from '../api';

function authHeaders(): HeadersInit {
  const token = getStoredAdminToken();
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export function AdminReferralPanel() {
  const [settings, setSettings] = useState<ReferralSettings>(DEFAULT_REFERRAL_SETTINGS);
  const [users, setUsers] = useState<ReferralUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'active'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, uRes] = await Promise.all([
        fetch('/api/referral/settings'),
        fetch('/api/referral/admin/users', { headers: authHeaders() }),
      ]);
      const sData = await sRes.json();
      const uData = await uRes.json();
      if (sData.settings) setSettings({ ...DEFAULT_REFERRAL_SETTINGS, ...sData.settings });
      if (uData.users) setUsers(uData.users);
    } catch {
      setMsg('خطا در بارگذاری');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveSettings() {
    setMsg('');
    try {
      const res = await fetch('/api/referral/settings', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      setMsg(data.success ? 'ذخیره شد' : data.error || 'خطا');
      if (data.settings) setSettings({ ...DEFAULT_REFERRAL_SETTINGS, ...data.settings });
    } catch {
      setMsg('خطا');
    }
  }

  async function approve(userId: string) {
    const res = await fetch('/api/referral/admin/approve', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    if (data.success) {
      setMsg('عضو تأیید شد — تخفیف‌ها قطعی شد');
      void load();
    } else setMsg(data.error || 'خطا');
  }

  async function reject(userId: string) {
    const res = await fetch('/api/referral/admin/reject', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    if (data.success) {
      setMsg('مسدود شد');
      void load();
    }
  }

  const filtered = users.filter((u) => {
    if (filter === 'pending' && u.status !== 'pending') return false;
    if (filter === 'active' && u.status !== 'active') return false;
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (
      u.name.toLowerCase().includes(s) ||
      u.phone.includes(s) ||
      u.referralCode.toLowerCase().includes(s)
    );
  });

  const pendingCount = users.filter((u) => u.status === 'pending').length;

  if (loading) return <p className="p-4 text-sm text-[var(--color-ink-muted)]">بارگذاری باشگاه مشتریان…</p>;

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h2 className="text-lg font-bold">باشگاه مشتریان</h2>
        <p className="text-xs text-[var(--color-ink-muted)] mt-1">
          تأیید اعضا، بانک اطلاعات، تنظیم تخفیف مادام‌العمر و متن پیام تبلیغاتی
          {pendingCount > 0 ? ` — ${pendingCount} نفر در انتظار تأیید` : ''}
        </p>
      </div>
      {msg && <p className="text-xs text-[var(--color-berry)]">{msg}</p>}

      <section className="rounded-xl border border-[var(--color-line)] p-4 space-y-3 bg-white dark:bg-[var(--color-surface)]">
        <h3 className="text-sm font-bold">تنظیمات</h3>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={settings.enabled} onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))} />
          طرح فعال
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.requireAdminApproval !== false}
            onChange={(e) => setSettings((s) => ({ ...s, requireAdminApproval: e.target.checked }))}
          />
          تأیید ادمین برای فعال‌سازی تخفیف الزامی است
        </label>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[10px] text-[var(--color-ink-muted)]">٪ معرف</label>
            <input
              type="number"
              value={settings.percentPerReferral}
              onChange={(e) => setSettings((s) => ({ ...s, percentPerReferral: Number(e.target.value) || 1 }))}
              className="w-full h-9 px-2 rounded-lg border border-[var(--color-line)] text-sm"
            />
          </div>
          <div>
            <label className="text-[10px] text-[var(--color-ink-muted)]">٪ عضو جدید با کد</label>
            <input
              type="number"
              value={settings.percentForReferee ?? 1}
              onChange={(e) => setSettings((s) => ({ ...s, percentForReferee: Number(e.target.value) || 1 }))}
              className="w-full h-9 px-2 rounded-lg border border-[var(--color-line)] text-sm"
            />
          </div>
          <div>
            <label className="text-[10px] text-[var(--color-ink-muted)]">سقف ٪</label>
            <input
              type="number"
              value={settings.maxDiscountPercent}
              onChange={(e) => setSettings((s) => ({ ...s, maxDiscountPercent: Number(e.target.value) || 30 }))}
              className="w-full h-9 px-2 rounded-lg border border-[var(--color-line)] text-sm"
            />
          </div>
        </div>
        <textarea
          rows={6}
          value={settings.promoPostTemplate}
          onChange={(e) => setSettings((s) => ({ ...s, promoPostTemplate: e.target.value }))}
          className="w-full px-3 py-2 rounded-lg border border-[var(--color-line)] text-sm font-mono"
        />
        <button type="button" onClick={() => void saveSettings()} className="px-4 py-2 rounded-lg bg-[var(--color-berry)] text-white text-sm font-semibold">
          ذخیره تنظیمات
        </button>
      </section>

      <section className="rounded-xl border border-[var(--color-line)] p-4 bg-white dark:bg-[var(--color-surface)]">
        <div className="flex flex-wrap gap-2 mb-3 items-center justify-between">
          <h3 className="text-sm font-bold">بانک اعضا ({users.length})</h3>
          <div className="flex gap-2 flex-wrap">
            {(['all', 'pending', 'active'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`text-[11px] px-2 py-1 rounded-full ${filter === f ? 'bg-[var(--color-berry)] text-white' : 'border border-[var(--color-line)]'}`}
              >
                {f === 'all' ? 'همه' : f === 'pending' ? 'در انتظار' : 'فعال'}
              </button>
            ))}
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جستجو"
              className="h-8 px-2 rounded-lg border border-[var(--color-line)] text-xs w-32"
            />
            <button type="button" onClick={() => void load()} className="text-xs text-[var(--color-berry)]">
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
                <th className="py-2 px-1">تخفیف</th>
                <th className="py-2 px-1">وضعیت</th>
                <th className="py-2 px-1">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-b border-[var(--color-line)]/50">
                  <td className="py-2 px-1">{u.name}</td>
                  <td className="py-2 px-1 font-mono">{u.phone}</td>
                  <td className="py-2 px-1 font-mono text-[var(--color-berry)]">{u.referralCode}</td>
                  <td className="py-2 px-1 font-mono">{u.referredBy || '—'}</td>
                  <td className="py-2 px-1">
                    {u.discountPercent}٪
                    {(u.pendingDiscountPercent || 0) > 0 ? ` (+${u.pendingDiscountPercent} معلق)` : ''}
                  </td>
                  <td className="py-2 px-1">
                    {u.status === 'pending' ? 'در انتظار' : u.status === 'active' ? 'فعال' : 'مسدود'}
                  </td>
                  <td className="py-2 px-1 space-x-1 space-x-reverse">
                    {u.status === 'pending' && (
                      <button type="button" onClick={() => void approve(u.id)} className="text-[var(--color-berry)] font-semibold">
                        تأیید
                      </button>
                    )}
                    {u.status !== 'blocked' && (
                      <button type="button" onClick={() => void reject(u.id)} className="text-red-600">
                        مسدود
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[var(--color-ink-muted)]">
                    موردی نیست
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

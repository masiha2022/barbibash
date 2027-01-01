/**
 * باشگاه مشتریان — مدیریت و ویرایش بانک اعضا
 */
import { useCallback, useEffect, useState } from 'react';
import type { ReferralSettings, ReferralUser } from '../types-referral';
import { DEFAULT_REFERRAL_SETTINGS } from '../types-referral';
import { getStoredAdminToken } from '../api';
import { AdminBroadcastPanel } from './AdminBroadcastPanel';

function authHeaders(): HeadersInit {
  const token = getStoredAdminToken();
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

const emptyEdit = (): Partial<ReferralUser> => ({
  name: '',
  phone: '',
  referralCode: '',
  referredBy: '',
  points: 0,
  discountPercent: 0,
  pendingDiscountPercent: 0,
  status: 'active',
});

export function AdminReferralPanel() {
  const [settings, setSettings] = useState<ReferralSettings>(DEFAULT_REFERRAL_SETTINGS);
  const [users, setUsers] = useState<ReferralUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'active' | 'blocked'>('all');
  const [editing, setEditing] = useState<Partial<ReferralUser> & { id?: string } | null>(null);
  const [saving, setSaving] = useState(false);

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
      if (uData.users) setUsers(uData.users as ReferralUser[]);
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
    setMsg('');
    try {
      const res = await fetch('/api/referral/settings', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      setMsg(data.success ? 'تنظیمات ذخیره شد' : data.error || 'خطا');
      if (data.settings) setSettings({ ...DEFAULT_REFERRAL_SETTINGS, ...data.settings });
    } catch {
      setMsg('خطا در ذخیره تنظیمات');
    }
  }

  async function approve(userId: string) {
    const res = await fetch('/api/referral/admin/approve', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    setMsg(data.success ? 'عضو تأیید شد' : data.error || 'خطا');
    if (data.success) void load();
  }

  async function reject(userId: string) {
    const res = await fetch('/api/referral/admin/reject', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    setMsg(data.success ? 'مسدود شد' : data.error || 'خطا');
    if (data.success) void load();
  }

  async function saveMember() {
    if (!editing) return;
    setSaving(true);
    setMsg('');
    try {
      const res = await fetch('/api/referral/admin/user', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(editing),
      });
      const data = await res.json();
      if (data.success) {
        setMsg(editing.id ? 'عضو به‌روز شد' : 'عضو جدید ثبت شد');
        setEditing(null);
        void load();
      } else setMsg(data.error || 'خطا در ذخیره عضو');
    } catch {
      setMsg('خطا در ارتباط');
    } finally {
      setSaving(false);
    }
  }

  async function deleteMember(userId: string) {
    if (!confirm('حذف این عضو قطعی است. ادامه می‌دهید؟')) return;
    const res = await fetch('/api/referral/admin/user', {
      method: 'DELETE',
      headers: authHeaders(),
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    setMsg(data.success ? 'حذف شد' : data.error || 'خطا');
    if (data.success) void load();
  }

  const filtered = users.filter((u) => {
    if (filter !== 'all' && u.status !== filter) return false;
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return (
      u.name.toLowerCase().includes(s) ||
      u.phone.includes(s) ||
      u.referralCode.toLowerCase().includes(s) ||
      (u.referredBy || '').toLowerCase().includes(s)
    );
  });

  const pendingCount = users.filter((u) => u.status === 'pending').length;

  if (loading) {
    return <p className="p-4 text-sm text-[var(--color-ink-muted)]">بارگذاری باشگاه مشتریان…</p>;
  }

  return (
    <div className="space-y-6" dir="rtl">
      <AdminBroadcastPanel onNotify={setMsg} />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--color-ink)]">باشگاه مشتریان</h2>
          <p className="text-xs text-[var(--color-ink-muted)] mt-1">
            ویرایش بانک اعضا، تأیید عضویت، تنظیم تخفیف و متن پیام تبلیغاتی
            {pendingCount > 0 ? ` — ${pendingCount} در انتظار تأیید` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(emptyEdit())}
          className="px-4 py-2 rounded-lg bg-[var(--color-berry)] text-white text-xs font-semibold shrink-0"
        >
          + عضو جدید
        </button>
      </div>

      {msg && <p className="text-xs text-[var(--color-berry)] bg-[var(--color-surface-muted)] rounded-lg px-3 py-2">{msg}</p>}

      {/* تنظیمات */}
      <section className="rounded-xl border border-[var(--color-line)] p-4 space-y-3 bg-white dark:bg-[var(--color-surface)]">
        <h3 className="text-sm font-bold">تنظیمات طرح</h3>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
          />
          طرح فعال
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.requireAdminApproval !== false}
            onChange={(e) => setSettings((s) => ({ ...s, requireAdminApproval: e.target.checked }))}
          />
          تأیید ادمین برای فعال‌سازی تخفیف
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
            <label className="text-[10px] text-[var(--color-ink-muted)]">٪ عضو با کد</label>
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
          rows={5}
          value={settings.promoPostTemplate}
          onChange={(e) => setSettings((s) => ({ ...s, promoPostTemplate: e.target.value }))}
          className="w-full px-3 py-2 rounded-lg border border-[var(--color-line)] text-sm font-mono"
        />
        <button
          type="button"
          onClick={() => void saveSettings()}
          className="px-4 py-2 rounded-lg bg-[var(--color-berry)] text-white text-sm font-semibold"
        >
          ذخیره تنظیمات
        </button>
      </section>

      {/* بانک اعضا */}
      <section className="rounded-xl border border-[var(--color-line)] p-4 bg-white dark:bg-[var(--color-surface)]">
        <div className="flex flex-wrap gap-2 mb-3 items-center justify-between">
          <h3 className="text-sm font-bold">بانک اعضا ({users.length})</h3>
          <div className="flex gap-2 flex-wrap items-center">
            {(['all', 'pending', 'active', 'blocked'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`text-[11px] px-2 py-1 rounded-full ${
                  filter === f ? 'bg-[var(--color-berry)] text-white' : 'border border-[var(--color-line)]'
                }`}
              >
                {f === 'all' ? 'همه' : f === 'pending' ? 'در انتظار' : f === 'active' ? 'فعال' : 'مسدود'}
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
            <button
              type="button"
              onClick={async () => {
                const res = await fetch('/api/referral/admin/repair-discounts', {
                  method: 'POST',
                  headers: authHeaders(),
                });
                const data = await res.json();
                setMsg(data.message || data.error || '');
                if (data.success) void load();
              }}
              className="text-xs px-2 py-1 rounded-lg border border-[var(--color-line)]"
            >
              بازمحاسبه امتیاز و تخفیف‌ها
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
                  <td className="py-2 px-1 whitespace-nowrap">
                    <div className="inline-flex flex-wrap gap-x-2 gap-y-1">
                      <button
                        type="button"
                        className="text-[var(--color-berry)] font-semibold"
                        onClick={() => setEditing({ ...u })}
                      >
                        ویرایش
                      </button>
                      {u.status === 'pending' && (
                        <button type="button" onClick={() => void approve(u.id)} className="text-emerald-600">
                          تأیید
                        </button>
                      )}
                      {u.status === 'active' && (u.referredBy || u.referredByUserId) && (u.discountPercent || 0) === 0 && (
                        <button type="button" onClick={() => void approve(u.id)} className="text-emerald-700">
                          بازمحاسبه
                        </button>
                      )}
                      {u.status !== 'blocked' && (
                        <button type="button" onClick={() => void reject(u.id)} className="text-amber-700">
                          مسدود
                        </button>
                      )}
                      <button type="button" onClick={() => void deleteMember(u.id)} className="text-red-600">
                        حذف
                      </button>
                    </div>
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

      {/* مودال ویرایش */}
      {editing && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4">
          <div
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-[var(--color-surface)] p-5 shadow-xl space-y-3"
            dir="rtl"
          >
            <h3 className="text-sm font-bold">{editing.id ? 'ویرایش عضو' : 'عضو جدید'}</h3>
            <input
              value={editing.name || ''}
              onChange={(e) => setEditing((x) => ({ ...x!, name: e.target.value }))}
              placeholder="نام"
              className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm"
            />
            <input
              value={editing.phone || ''}
              onChange={(e) => setEditing((x) => ({ ...x!, phone: e.target.value }))}
              placeholder="موبایل"
              className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm font-mono"
            />
            <input
              value={editing.referralCode || ''}
              onChange={(e) => setEditing((x) => ({ ...x!, referralCode: e.target.value.toUpperCase() }))}
              placeholder="کد معرف اختصاصی"
              className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm font-mono"
            />
            <input
              value={editing.referredBy || ''}
              onChange={(e) => setEditing((x) => ({ ...x!, referredBy: e.target.value.toUpperCase() }))}
              placeholder="کد معرف والد (اختیاری)"
              className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm font-mono"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-[var(--color-ink-muted)]">امتیاز</label>
                <input
                  type="number"
                  value={editing.points ?? 0}
                  onChange={(e) => setEditing((x) => ({ ...x!, points: Number(e.target.value) || 0 }))}
                  className="w-full h-9 px-2 rounded-lg border border-[var(--color-line)] text-sm"
                />
              </div>
              <div>
                <label className="text-[10px] text-[var(--color-ink-muted)]">تخفیف ٪</label>
                <input
                  type="number"
                  value={editing.discountPercent ?? 0}
                  onChange={(e) => setEditing((x) => ({ ...x!, discountPercent: Number(e.target.value) || 0 }))}
                  className="w-full h-9 px-2 rounded-lg border border-[var(--color-line)] text-sm"
                />
              </div>
              <div>
                <label className="text-[10px] text-[var(--color-ink-muted)]">معلق ٪</label>
                <input
                  type="number"
                  value={editing.pendingDiscountPercent ?? 0}
                  onChange={(e) =>
                    setEditing((x) => ({ ...x!, pendingDiscountPercent: Number(e.target.value) || 0 }))
                  }
                  className="w-full h-9 px-2 rounded-lg border border-[var(--color-line)] text-sm"
                />
              </div>
            </div>
            <select
              value={editing.status || 'active'}
              onChange={(e) =>
                setEditing((x) => ({
                  ...x!,
                  status: e.target.value as ReferralUser['status'],
                }))
              }
              className="w-full h-10 px-3 rounded-lg border border-[var(--color-line)] text-sm"
            >
              <option value="pending">در انتظار</option>
              <option value="active">فعال</option>
              <option value="blocked">مسدود</option>
            </select>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveMember()}
                className="flex-1 h-11 rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold disabled:opacity-60"
              >
                {saving ? '…' : 'ذخیره'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 h-11 rounded-xl border border-[var(--color-line)] text-sm"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminReferralPanel;

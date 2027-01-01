/**
 * پیام گروهی تبلیغاتی / اطلاع‌رسانی — باشگاه مشتریان
 * فقط صندوق پیام درون‌برنامه‌ای (بدون واتساپ)
 */
import { useState } from 'react';
import { getStoredAdminToken } from '../api';

interface Props {
  onNotify: (msg: string) => void;
}

export function AdminBroadcastPanel({ onNotify }: Props) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'all' | 'buyers'>('all');
  const [sending, setSending] = useState(false);

  const send = async () => {
    const t = title.trim();
    const b = body.trim();
    if (t.length < 2 || b.length < 4) {
      onNotify('عنوان و متن پیام را کامل وارد کنید');
      return;
    }
    setSending(true);
    try {
      const token = getStoredAdminToken();
      const res = await fetch('/api/admin/inbox/broadcast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ title: t.slice(0, 120), body: b.slice(0, 2000), audience }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'ارسال ناموفق');
      onNotify(
        audience === 'buyers'
          ? 'پیام گروهی برای مشتریان دارای سابقه خرید در صندوق پیام ثبت شد'
          : 'پیام گروهی برای همه اعضا در صندوق پیام ثبت شد'
      );
      setTitle('');
      setBody('');
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا در ارسال پیام گروهی');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 space-y-3 text-xs mb-3">
      <div>
        <h3 className="text-sm font-bold text-[var(--color-ink)]">پیام گروهی تبلیغاتی و اطلاع‌رسانی</h3>
        <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed mt-1">
          متن مستقیماً به صندوق پیام درون‌برنامه‌ای اعضا ارسال می‌شود (کد تخفیف، شارژ مکمل، کمپین و …).
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="عنوان پیام"
          className="px-3 py-2 rounded-lg border border-[var(--color-line)] bg-transparent"
        />
        <select
          value={audience}
          onChange={(e) => setAudience(e.target.value as 'all' | 'buyers')}
          className="px-3 py-2 rounded-lg border border-[var(--color-line)] bg-transparent"
        >
          <option value="all">همه کاربران صندوق</option>
          <option value="buyers">فقط دارای سابقه خرید</option>
        </select>
      </div>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        placeholder="متن پیام درون‌برنامه‌ای…"
        className="w-full px-3 py-2 rounded-lg border border-[var(--color-line)] bg-transparent"
      />
      <button
        type="button"
        disabled={sending}
        onClick={() => void send()}
        className="px-4 py-2 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
      >
        {sending ? '…' : 'ارسال به صندوق پیام'}
      </button>
    </div>
  );
}

export default AdminBroadcastPanel;

/**
 * ارسال پیام گروهی درون‌برنامه‌ای + سوئیچ تأیید خودکار مشتریان قدیمی
 */
import { useState } from 'react';
import { getStoredAdminToken } from '../api';
import { toPersianDigits } from '../utils/format';

interface Props {
  autoConfirmReturningCustomers?: boolean;
  onToggleAutoConfirm?: (value: boolean) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function AdminBroadcastPanel({
  autoConfirmReturningCustomers = true,
  onToggleAutoConfirm,
  onNotify,
}: Props) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'all' | 'buyers'>('all');
  const [sending, setSending] = useState(false);
  const [toggling, setToggling] = useState(false);

  const send = async () => {
    if (!title.trim() || !body.trim()) {
      onNotify('عنوان و متن را وارد کنید');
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
        body: JSON.stringify({ title: title.trim(), body: body.trim(), audience }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'ارسال ناموفق');
      onNotify('پیام گروهی در صندوق مشتریان ثبت شد');
      setTitle('');
      setBody('');
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'خطا');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 space-y-3 text-xs mb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold">پیام گروهی و مسیر سریع مشتریان قدیمی</h3>
        {onToggleAutoConfirm && (
          <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={autoConfirmReturningCustomers}
              disabled={toggling}
              onChange={async (e) => {
                setToggling(true);
                try {
                  await onToggleAutoConfirm(e.target.checked);
                } finally {
                  setToggling(false);
                }
              }}
            />
            تأیید خودکار مشتریان قدیمی (مسیر سریع فیش)
          </label>
        )}
      </div>
      <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed">
        مشتریانی که حداقل یک سفارش با فیش تأییدشده / ارسال‌شده دارند، در صورت روشن بودن سوئیچ، سفارش جدیدشان مستقیم وارد «منتظر فیش» می‌شود.
      </p>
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

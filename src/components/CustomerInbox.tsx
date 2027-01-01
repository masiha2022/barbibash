/**
 * صندوق پیام درون‌برنامه‌ای مشتری
 */
import { useCallback, useEffect, useState } from 'react';
import { toPersianDigits } from '../utils/format';
import type { InboxMessage } from '../types';

interface Props {
  phone: string;
  onUnreadChange?: (n: number) => void;
}

export function CustomerInbox({ phone, onUnreadChange }: Props) {
  const [messages, setMessages] = useState<(InboxMessage & { read?: boolean })[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const digits = String(phone || '').replace(/\D/g, '');
      const res = await fetch(`/api/inbox/mine?phone=${encodeURIComponent(digits)}`);
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'خطا');
      setMessages(data.messages || []);
      onUnreadChange?.(Number(data.unread) || 0);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'خطا');
    } finally {
      setLoading(false);
    }
  }, [phone, onUnreadChange]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAll = async () => {
    const digits = String(phone || '').replace(/\D/g, '');
    await fetch('/api/inbox/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: digits }),
    });
    setMessages((prev) => prev.map((m) => ({ ...m, read: true })));
    onUnreadChange?.(0);
  };

  const unread = messages.filter((m) => !m.read).length;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">
          صندوق پیام‌ها
          {unread > 0 && (
            <span className="mr-2 inline-flex min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] items-center justify-center align-middle">
              {toPersianDigits(unread)}
            </span>
          )}
        </h2>
        <div className="flex gap-2">
          {unread > 0 && (
            <button
              type="button"
              onClick={() => void markAll()}
              className="text-[11px] font-semibold text-[var(--color-berry)] cursor-pointer"
            >
              همه خوانده شد
            </button>
          )}
          <button type="button" onClick={() => void load()} className="text-[11px] text-[var(--color-ink-muted)] cursor-pointer">
            بازخوانی
          </button>
        </div>
      </div>
      {loading && <p className="text-xs text-[var(--color-ink-muted)]">در حال بارگذاری…</p>}
      {err && <p className="text-xs text-red-600">{err}</p>}
      {!loading && messages.length === 0 && (
        <p className="text-xs text-center text-[var(--color-ink-muted)] py-6">پیامی نیست</p>
      )}
      <ul className="space-y-2">
        {messages.map((m) => (
          <li
            key={m.id}
            className={`rounded-xl border p-3 text-xs space-y-1 ${
              m.read
                ? 'border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)]'
                : 'border-[var(--color-berry)]/40 bg-[var(--color-berry)]/5'
            }`}
          >
            <div className="flex justify-between gap-2">
              <p className="font-bold text-[var(--color-ink)]">{m.title}</p>
              <time className="text-[10px] text-[var(--color-ink-muted)] shrink-0">
                {new Date(m.createdAt).toLocaleDateString('fa-IR')}
              </time>
            </div>
            <p className="text-[var(--color-ink-muted)] leading-relaxed whitespace-pre-wrap">{m.body}</p>
            {!m.read && (
              <span className="inline-block text-[9px] font-bold text-[var(--color-berry)]">جدید</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

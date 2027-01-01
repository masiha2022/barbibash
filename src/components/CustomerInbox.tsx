/**
 * صندوق پیام مشتری
 * - با باز شدن تب، پیام‌های خوانده‌نشده خودکار خوانده می‌شوند و بج صفر می‌شود
 * - بدون دکمهٔ اضافی «مشاهده / تأیید خواندن»
 * - فقط پاسخ زیر هر پیام
 */
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, RefreshCw } from 'lucide-react';
import { toPersianDigits } from '../utils/format';
import type { InboxMessage } from '../types';

interface InboxReply {
  id: string;
  text: string;
  createdAt: string;
  fromPhone: string;
}

type InboxRow = InboxMessage & {
  read?: boolean;
  replies?: InboxReply[];
};

interface Props {
  phone: string;
  onUnreadChange?: (n: number) => void;
  /** وقتی تب صندوق باز شد، true — auto-read */
  autoMarkOnOpen?: boolean;
}

export function CustomerInbox({ phone, onUnreadChange, autoMarkOnOpen = true }: Props) {
  const [messages, setMessages] = useState<InboxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sendMsg, setSendMsg] = useState('');
  const markedRef = useRef(false);

  const digits = String(phone || '').replace(/\D/g, '');

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await fetch(`/api/inbox/mine?phone=${encodeURIComponent(digits)}`);
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'خطا در دریافت پیام‌ها');
      setMessages(data.messages || []);
      onUnreadChange?.(Number(data.unread) || 0);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'خطا');
    } finally {
      setLoading(false);
    }
  }, [digits, onUnreadChange]);

  useEffect(() => {
    markedRef.current = false;
    void load();
  }, [load]);

  const markRead = useCallback(
    async (ids?: string[]) => {
      if (!digits || digits.length < 7) return;
      try {
        await fetch('/api/inbox/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: digits, ids: ids || null }),
        });
        setMessages((prev) =>
          prev.map((m) => {
            if (!ids || ids.includes(m.id)) return { ...m, read: true };
            return m;
          })
        );
        // بج هدر و تب باید بلافاصله صفر شود و با رفرش برنگردد
        if (!ids) {
          onUnreadChange?.(0);
        } else {
          setMessages((prev) => {
            const left = prev.filter((m) => !m.read && !ids.includes(m.id)).length;
            onUnreadChange?.(left);
            return prev;
          });
          // پس از mark همهٔ خوانده‌نشده‌ها معمولاً صفر می‌شود
          onUnreadChange?.(0);
        }
      } catch {
        /* silent */
      }
    },
    [digits, onUnreadChange]
  );

  // باز شدن صندوق → همه خوانده‌شده
  useEffect(() => {
    if (!autoMarkOnOpen || loading || markedRef.current || messages.length === 0) return;
    const unreadIds = messages.filter((m) => !m.read).map((m) => m.id);
    if (unreadIds.length === 0) {
      markedRef.current = true;
      onUnreadChange?.(0);
      return;
    }
    markedRef.current = true;
    void markRead(unreadIds).then(() => onUnreadChange?.(0));
  }, [autoMarkOnOpen, loading, messages, markRead, onUnreadChange]);

  const submitReply = async (e: FormEvent, messageId: string) => {
    e.preventDefault();
    const text = (replyText[messageId] || '').trim();
    if (!text || text.length < 2) return;
    setSendingId(messageId);
    setSendMsg('');
    try {
      const res = await fetch('/api/inbox/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: digits,
          messageId,
          text: text.slice(0, 1000),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'ارسال پاسخ ناموفق');
      setReplyText((prev) => ({ ...prev, [messageId]: '' }));
      setSendMsg('پاسخ شما ثبت شد و به ادمین اطلاع داده می‌شود.');
      if (data.reply) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  read: true,
                  replies: [...(m.replies || []), data.reply as InboxReply],
                }
              : m
          )
        );
      }
    } catch (e) {
      setSendMsg(e instanceof Error ? e.message : 'خطا در ارسال پاسخ');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--color-ink)]">صندوق پیام</h3>
          <p className="text-[11px] text-[var(--color-ink-muted)]">پیام‌های فروشگاه و یادآوری سفارش</p>
        </div>
        <button
          type="button"
          onClick={() => {
            markedRef.current = false;
            void load();
          }}
          className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl text-[11px] font-semibold text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          بازخوانی
        </button>
      </div>

      {loading && (
        <div className="rounded-2xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-6 text-center text-xs text-[var(--color-ink-muted)]">
          در حال بارگذاری پیام‌ها…
        </div>
      )}
      {err && (
        <p className="text-xs text-red-600 bg-red-50 dark:bg-red-950/30 rounded-xl px-3 py-2">{err}</p>
      )}
      {sendMsg && (
        <p className="text-xs text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl px-3 py-2">{sendMsg}</p>
      )}

      {!loading && messages.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] py-10 text-center">
          <MessageCircle className="w-8 h-8 mx-auto text-[var(--color-ink-subtle)] mb-2 opacity-60" />
          <p className="text-xs text-[var(--color-ink-muted)]">هنوز پیامی در صندوق شما نیست</p>
        </div>
      )}

      <ul className="space-y-2.5">
        {messages.map((m) => (
          <li
            key={m.id}
            className={[
              'rounded-2xl border overflow-hidden',
              m.read
                ? 'border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] shadow-sm'
                : 'border-[var(--color-berry)]/40 bg-[var(--color-berry)]/5',
            ].join(' ')}
          >
            <div className="p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-sm text-[var(--color-ink)] leading-snug">{m.title}</p>
                <time className="text-[10px] text-[var(--color-ink-muted)] shrink-0 tabular-nums">
                  {new Date(m.createdAt).toLocaleDateString('fa-IR')}
                </time>
              </div>
              <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed whitespace-pre-wrap">{m.body}</p>
              {(m.replies?.length || 0) > 0 && (
                <div className="space-y-2 pt-1 border-t border-[var(--color-line)]/50">
                  <p className="text-[10px] font-bold text-[var(--color-ink-muted)]">پاسخ‌های شما</p>
                  {m.replies!.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl bg-[var(--color-surface-muted)] px-3 py-2 text-[11px] text-[var(--color-ink)]"
                    >
                      <p className="whitespace-pre-wrap">{r.text}</p>
                      <time className="text-[10px] text-[var(--color-ink-subtle)]">
                        {new Date(r.createdAt).toLocaleString('fa-IR')}
                      </time>
                    </div>
                  ))}
                </div>
              )}
              <form
                onSubmit={(e) => void submitReply(e, m.id)}
                className="flex gap-2 items-end pt-1"
              >
                <textarea
                  value={replyText[m.id] || ''}
                  onChange={(e) => setReplyText((prev) => ({ ...prev, [m.id]: e.target.value }))}
                  rows={2}
                  placeholder="پاسخ شما…"
                  className="flex-1 px-3 py-2 rounded-xl border border-[var(--color-line)] bg-transparent text-xs resize-none"
                />
                <button
                  type="submit"
                  disabled={sendingId === m.id || !(replyText[m.id] || '').trim()}
                  className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[var(--color-berry)] text-white disabled:opacity-50 inline-flex items-center justify-center cursor-pointer"
                  aria-label="ارسال پاسخ"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </li>
        ))}
      </ul>

      {!loading && messages.length > 0 && (
        <p className="text-[10px] text-center text-[var(--color-ink-subtle)]">
          {toPersianDigits(messages.length)} پیام
        </p>
      )}
    </div>
  );
}

export default CustomerInbox;

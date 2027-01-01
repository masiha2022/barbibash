/**
 * صندوق پیام‌های تعاملی مشتری
 * - مشاهده → علامت‌گذاری خودکار خوانده‌شده (isRead)
 * - پاسخ مستقیم زیر هر پیام
 * - به‌روزرسانی فوری بج نوتیفیکیشن
 */
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, RefreshCw, CheckCheck } from 'lucide-react';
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
  /** وقتی تب صندوق باز شد، true بفرست تا auto-read اجرا شود */
  autoMarkOnOpen?: boolean;
}

export function CustomerInbox({ phone, onUnreadChange, autoMarkOnOpen = true }: Props) {
  const [messages, setMessages] = useState<InboxRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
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
    void load();
  }, [load]);

  /** علامت‌گذاری خوانده‌شده — همه یا فقط idهای مشخص */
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
        const nextUnread = ids
          ? Math.max(
              0,
              messages.filter((m) => !m.read && !ids.includes(m.id)).length
            )
          : 0;
        onUnreadChange?.(ids ? nextUnread : 0);
      } catch {
        /* silent */
      }
    },
    [digits, messages, onUnreadChange]
  );

  // وقتی تب صندوق باز می‌شود → همه پیام‌ها را خوانده‌شده کن
  useEffect(() => {
    if (!autoMarkOnOpen || loading || markedRef.current || messages.length === 0) return;
    const unreadIds = messages.filter((m) => !m.read).map((m) => m.id);
    if (unreadIds.length === 0) {
      markedRef.current = true;
      return;
    }
    markedRef.current = true;
    void markRead(unreadIds);
  }, [autoMarkOnOpen, loading, messages, markRead]);

  const openMessage = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
    const m = messages.find((x) => x.id === id);
    if (m && !m.read) {
      void markRead([id]);
    }
  };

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
      // به‌روزرسانی محلی
      if (data.reply) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, replies: [...(m.replies || []), data.reply] }
              : m
          )
        );
      } else {
        void load();
      }
    } catch (err) {
      setSendMsg(err instanceof Error ? err.message : 'خطا در ارسال');
    } finally {
      setSendingId(null);
    }
  };

  const unread = messages.filter((m) => !m.read).length;

  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-sm font-bold text-[var(--color-ink)] flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-[var(--color-berry)]" />
          صندوق پیام‌ها
          {unread > 0 && (
            <span className="inline-flex min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold items-center justify-center">
              {toPersianDigits(unread)}
            </span>
          )}
        </h2>
        <div className="flex items-center gap-2">
          {unread > 0 && (
            <button
              type="button"
              onClick={() => void markRead()}
              className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl text-[11px] font-semibold text-[var(--color-berry)] hover:bg-[var(--color-berry)]/10 transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              همه خوانده شد
            </button>
          )}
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
        {messages.map((m) => {
          const isOpen = expandedId === m.id;
          return (
            <li
              key={m.id}
              className={[
                'rounded-2xl border transition-shadow overflow-hidden',
                m.read
                  ? 'border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] shadow-sm'
                  : 'border-[var(--color-berry)]/40 bg-[var(--color-berry)]/5 shadow-[var(--bb-shadow-card)]',
              ].join(' ')}
            >
              <button
                type="button"
                onClick={() => openMessage(m.id)}
                className="w-full text-right p-3.5 min-h-[56px] flex flex-col gap-1 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-sm text-[var(--color-ink)] leading-snug">{m.title}</p>
                  <time className="text-[10px] text-[var(--color-ink-muted)] shrink-0 tabular-nums">
                    {new Date(m.createdAt).toLocaleDateString('fa-IR')}
                  </time>
                </div>
                <p
                  className={[
                    'text-xs text-[var(--color-ink-muted)] leading-relaxed',
                    isOpen ? 'whitespace-pre-wrap' : 'line-clamp-2',
                  ].join(' ')}
                >
                  {m.body}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  {!m.read && (
                    <span className="inline-block text-[9px] font-bold text-white bg-[var(--color-berry)] px-1.5 py-0.5 rounded-full">
                      جدید
                    </span>
                  )}
                  {(m.replies?.length || 0) > 0 && (
                    <span className="text-[10px] text-[var(--color-ink-muted)]">
                      {toPersianDigits(m.replies!.length)} پاسخ
                    </span>
                  )}
                  <span className="text-[10px] text-[var(--color-ink-subtle)] mr-auto">
                    {isOpen ? 'بستن ▲' : 'مشاهده و پاسخ ▼'}
                  </span>
                </div>
              </button>

              {isOpen && (
                <div className="px-3.5 pb-3.5 space-y-3 border-t border-[var(--color-line)]/60 bg-[var(--color-surface-muted)]/40">
                  {/* پاسخ‌های قبلی مشتری */}
                  {(m.replies || []).length > 0 && (
                    <div className="space-y-2 pt-2">
                      <p className="text-[10px] font-bold text-[var(--color-ink-muted)]">پاسخ‌های شما</p>
                      {m.replies!.map((r) => (
                        <div
                          key={r.id}
                          className="rounded-xl bg-white dark:bg-[var(--color-surface)] border border-[var(--color-line)] px-3 py-2 text-xs"
                        >
                          <p className="text-[var(--color-ink)] leading-relaxed whitespace-pre-wrap">{r.text}</p>
                          <time className="text-[9px] text-[var(--color-ink-muted)] mt-1 block">
                            {new Date(r.createdAt).toLocaleString('fa-IR')}
                          </time>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* باکس پاسخ سریع */}
                  <form onSubmit={(e) => void submitReply(e, m.id)} className="space-y-2 pt-1">
                    <label className="block text-[11px] font-semibold text-[var(--color-ink)]">
                      پاسخ سریع به این پیام
                    </label>
                    <textarea
                      value={replyText[m.id] || ''}
                      onChange={(e) =>
                        setReplyText((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      rows={3}
                      maxLength={1000}
                      placeholder="پیام خود را بنویسید…"
                      className="w-full text-sm border border-[var(--color-line)] rounded-xl p-3 bg-white dark:bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-berry)]/30 resize-none min-h-[80px]"
                    />
                    <button
                      type="submit"
                      disabled={sendingId === m.id || !(replyText[m.id] || '').trim()}
                      className="w-full min-h-[48px] rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[var(--bb-shadow-cta)] hover:bg-[var(--color-berry-hover)] disabled:opacity-50 disabled:shadow-none transition-all active:scale-[0.98]"
                    >
                      <Send className="w-4 h-4" />
                      {sendingId === m.id ? 'در حال ارسال…' : 'ارسال پاسخ'}
                    </button>
                  </form>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default CustomerInbox;

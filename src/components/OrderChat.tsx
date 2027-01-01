/**
 * چت درون‌سفارشی — پاسخ سریع قابل‌ویرایش + ویرایش آخرین پیام
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { QUICK_REPLIES_ADMIN, QUICK_REPLIES_CUSTOMER } from '../shared/orderFlow';
import type { OrderMessage } from '../types';

export interface OrderChatProps {
  orderId: string;
  role: 'customer' | 'admin';
  messages: OrderMessage[];
  phone?: string;
  adminToken?: string | null;
  disabled?: boolean;
  onMessagesChange?: (messages: OrderMessage[]) => void;
  /** زمینه برای متن پیش‌فرض هوشمند در پاسخ‌های سریع ادمین */
  context?: {
    customerName?: string;
    trackingCode?: string;
  };
  autoFocus?: boolean;
}

export function OrderChat({
  orderId,
  role,
  messages: initial,
  phone,
  adminToken,
  disabled,
  onMessagesChange,
  context,
  autoFocus = false,
}: OrderChatProps) {
  const [messages, setMessages] = useState<OrderMessage[]>(initial || []);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [draftFromQuick, setDraftFromQuick] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocus) {
      const tmr = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(tmr);
    }
  }, [autoFocus, orderId]);

  useEffect(() => {
    setMessages(initial || []);
  }, [initial]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!orderId) return;
    const mark = async () => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (role === 'admin' && adminToken) headers.Authorization = `Bearer ${adminToken}`;
        await fetch(`/api/orders/${encodeURIComponent(orderId)}/messages/read`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ role, phone }),
        });
        setMessages((prev) =>
          prev.map((m) => {
            if (role === 'customer' && m.sender === 'admin') return { ...m, readByCustomer: true };
            if (role === 'admin' && m.sender === 'customer') return { ...m, readByAdmin: true };
            return m;
          })
        );
      } catch {
        /* silent */
      }
    };
    void mark();
  }, [orderId, role, phone, adminToken]);

  const send = useCallback(
    async (body: string) => {
      const trimmed = body.trim();
      if (!trimmed || sending || disabled) return;
      setSending(true);
      setError('');
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (role === 'admin' && adminToken) headers.Authorization = `Bearer ${adminToken}`;
        const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/messages`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ text: trimmed, role, phone }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setError(data.error || 'ارسال ناموفق');
          return;
        }
        const next = Array.isArray(data.messages) ? data.messages : [...messages, data.message];
        setMessages(next);
        onMessagesChange?.(next);
        setText('');
        setDraftFromQuick(false);
      } catch {
        setError('ارتباط برقرار نشد');
      } finally {
        setSending(false);
      }
    },
    [orderId, role, phone, adminToken, sending, disabled, messages, onMessagesChange]
  );

  const applyQuick = (q: string) => {
    const name = context?.customerName || 'مشتری';
    const code = context?.trackingCode || '';
    let filled = q;
    if (role === 'admin') {
      filled = q
        .replace(/\{name\}/g, name)
        .replace(/\{code\}/g, code)
        .replace(/\{tracking\}/g, code);
      // اگر template نبود، پیشوند هوشمند
      if (filled === q && code) {
        filled = `${q}${code ? ` (سفارش ${code})` : ''}`;
      }
    }
    setText(filled);
    setDraftFromQuick(true);
  };

  const canEditMessage = (m: OrderMessage, index: number) => {
    if (m.sender !== role) return false;
    // آخرین پیام خود کاربر
    let lastOwn = -1;
    for (let i = 0; i < messages.length; i++) {
      if (messages[i].sender === role) lastOwn = i;
    }
    if (index !== lastOwn) return false;
    // طرف مقابل بعدش پاسخ نداده
    for (let i = index + 1; i < messages.length; i++) {
      if (messages[i].sender !== role) return false;
    }
    return true;
  };

  const saveEdit = async () => {
    if (!editingId || !editText.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (role === 'admin' && adminToken) headers.Authorization = `Bearer ${adminToken}`;
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/messages/edit`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ messageId: editingId, text: editText.trim(), role, phone }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'ویرایش ناموفق');
        return;
      }
      const next = Array.isArray(data.messages) ? data.messages : messages;
      setMessages(next);
      onMessagesChange?.(next);
      setEditingId(null);
      setEditText('');
    } catch {
      setError('ارتباط برقرار نشد');
    } finally {
      setSending(false);
    }
  };

  const quick = role === 'admin' ? QUICK_REPLIES_ADMIN : QUICK_REPLIES_CUSTOMER;

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] overflow-hidden">
      <div className="max-h-52 overflow-y-auto p-2 space-y-1.5">
        {messages.length === 0 && (
          <p className="text-[10px] text-center text-[var(--color-ink-muted)] py-4">هنوز پیامی نیست</p>
        )}
        {messages.map((m, index) => {
          const mine = m.sender === role;
          const editable = canEditMessage(m, index);
          return (
            <div key={m.id} className={['flex', mine ? 'justify-start' : 'justify-end'].join(' ')}>
              <div
                className={[
                  'max-w-[85%] rounded-lg px-2.5 py-1.5 leading-relaxed text-[11px]',
                  mine
                    ? 'bg-[var(--color-berry)] text-white'
                    : 'bg-[var(--color-surface-muted)] text-[var(--color-ink)]',
                ].join(' ')}
              >
                {editingId === m.id ? (
                  <div className="space-y-1.5">
                    <textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={3}
                      className="w-full text-[11px] rounded-md p-1.5 text-[var(--color-ink)] bg-white border border-[var(--color-line)]"
                    />
                    <div className="flex gap-1">
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => void saveEdit()}
                        className="px-2 py-1 rounded bg-white text-[var(--color-berry)] text-[10px] font-bold"
                      >
                        ذخیره
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditText('');
                        }}
                        className="px-2 py-1 rounded bg-white/20 text-[10px]"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    <p className={['text-[9px] mt-0.5 opacity-70', mine ? 'text-white' : ''].join(' ')}>
                      {m.sender === 'admin' ? 'فروشگاه' : 'مشتری'} ·{' '}
                      {new Date(m.createdAt).toLocaleString('fa-IR', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {editable && (
                        <button
                          type="button"
                          className="mr-2 underline opacity-90"
                          onClick={() => {
                            setEditingId(m.id);
                            setEditText(m.text);
                          }}
                        >
                          ویرایش
                        </button>
                      )}
                    </p>
                  </>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* پاسخ‌های سریع → پر کردن textarea قابل ویرایش */}
      <div className="px-2 pb-1 flex flex-wrap gap-1">
        {quick.map((q) => (
          <button
            key={q}
            type="button"
            disabled={disabled || sending}
            onClick={() => applyQuick(q)}
            className="text-[9px] px-2 py-1 rounded-full border border-[var(--color-line)] hover:border-[var(--color-berry)] cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1 p-2 border-t border-[var(--color-line)]">
        {draftFromQuick && (
          <p className="text-[9px] text-[var(--color-ink-muted)] px-0.5">
            متن پیش‌فرض را ویرایش کنید، سپس «ارسال و ثبت» را بزنید.
          </p>
        )}
        <textarea
          ref={inputRef}
          value={text}
          disabled={disabled || sending}
          onChange={(e) => {
            setText(e.target.value);
            setDraftFromQuick(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (text.trim() && !sending && !disabled) void send(text);
            }
          }}
          rows={draftFromQuick || text.length > 40 ? 3 : 2}
          placeholder={role === 'admin' ? 'پیام سفارشی برای مشتری…' : 'پیام…'}
          className="w-full text-[11px] px-2 py-1.5 rounded-lg border border-[var(--color-line)] bg-transparent outline-none focus:border-[var(--color-berry)] resize-none min-h-[48px]"
          aria-label="متن پیام سفارشی"
        />
        <button
          type="button"
          disabled={disabled || sending || !text.trim()}
          onClick={() => void send(text)}
          className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
        >
          {sending ? 'در حال ارسال…' : 'ارسال پیام'}
        </button>
      </div>
      {error && <p className="px-3 pb-2 text-[10px] text-red-600">{error}</p>}
    </div>
  );
}

export default OrderChat;

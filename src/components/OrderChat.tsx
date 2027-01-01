/**
 * چت سازنده درون‌سفارشی — پینگ‌پونگ مشتری ↔ ادمین + پاسخ سریع
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  QUICK_REPLIES_ADMIN,
  QUICK_REPLIES_CUSTOMER,
} from '../shared/orderFlow';
import type { OrderMessage } from '../types';

export interface OrderChatProps {
  orderId: string;
  role: 'customer' | 'admin';
  messages: OrderMessage[];
  /** شماره مشتری برای احراز هویت سمت مشتری */
  phone?: string;
  adminToken?: string | null;
  disabled?: boolean;
  onMessagesChange?: (messages: OrderMessage[]) => void;
}

export function OrderChat({
  orderId,
  role,
  messages: initial,
  phone,
  adminToken,
  disabled,
  onMessagesChange,
}: OrderChatProps) {
  const [messages, setMessages] = useState<OrderMessage[]>(initial || []);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages(initial || []);
  }, [initial]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // علامت‌خوانی هنگام باز شدن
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
      } catch {
        setError('ارتباط برقرار نشد');
      } finally {
        setSending(false);
      }
    },
    [orderId, role, phone, adminToken, sending, disabled, messages, onMessagesChange]
  );

  const quick = role === 'admin' ? QUICK_REPLIES_ADMIN : QUICK_REPLIES_CUSTOMER;

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] overflow-hidden">
      <div className="px-3 py-2 border-b border-[var(--color-line)] text-[11px] font-bold text-[var(--color-ink)]">
        گفت‌وگوی سفارش
      </div>
      <div className="max-h-48 overflow-y-auto px-3 py-2 space-y-2 text-[11px]">
        {messages.length === 0 && (
          <p className="text-[var(--color-ink-muted)] text-center py-3">هنوز پیامی نیست — از پاسخ سریع استفاده کنید.</p>
        )}
        {messages.map((m) => {
          const mine = m.sender === role;
          return (
            <div
              key={m.id}
              className={['flex', mine ? 'justify-start' : 'justify-end'].join(' ')}
            >
              <div
                className={[
                  'max-w-[85%] rounded-lg px-2.5 py-1.5 leading-relaxed',
                  mine
                    ? 'bg-[var(--color-berry)] text-white'
                    : 'bg-[var(--color-surface-muted)] text-[var(--color-ink)]',
                ].join(' ')}
              >
                <p>{m.text}</p>
                <p className={['text-[9px] mt-0.5 opacity-70', mine ? 'text-white' : ''].join(' ')}>
                  {m.sender === 'admin' ? 'فروشگاه' : 'مشتری'} ·{' '}
                  {new Date(m.createdAt).toLocaleString('fa-IR', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <div className="px-2 pb-2 flex flex-wrap gap-1">
        {quick.map((q) => (
          <button
            key={q}
            type="button"
            disabled={disabled || sending}
            onClick={() => void send(q)}
            className="text-[9px] px-2 py-1 rounded-full border border-[var(--color-line)] hover:border-[var(--color-berry)] cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>
      <div className="flex gap-1 p-2 border-t border-[var(--color-line)]">
        <input
          type="text"
          value={text}
          disabled={disabled || sending}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void send(text);
            }
          }}
          placeholder="پیام…"
          className="flex-1 text-[11px] px-2 py-1.5 rounded-lg border border-[var(--color-line)] bg-transparent outline-none focus:border-[var(--color-berry)]"
        />
        <button
          type="button"
          disabled={disabled || sending || !text.trim()}
          onClick={() => void send(text)}
          className="px-3 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
        >
          ارسال
        </button>
      </div>
      {error && <p className="px-3 pb-2 text-[10px] text-red-600">{error}</p>}
    </div>
  );
}

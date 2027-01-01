/**
 * تایم‌لاین افقی تک‌خطی سفارش — مناسب موبایل 360px+
 */
import { CUSTOMER_STEPPER_STEPS, getOrderActionMeta, stepperState } from '../shared/orderFlow';
import type { Order, OrderStatus } from '../types';

export interface OrderStepperProps {
  status: OrderStatus | string;
  /** اختیاری: برای برچسب «نوبت شما / نوبت ادمین» */
  order?: Pick<Order, 'status' | 'paymentReceiptUrl' | 'paymentReceiptUrls' | 'confirmedAt' | 'createdAt' | 'postalTrackingNumber' | 'customerMessage' | 'cancelReason' | 'messages'>;
  compact?: boolean;
}

export function OrderStepper({ status, order, compact }: OrderStepperProps) {
  const st = status as OrderStatus;
  const { activeIndex, completed, cancelled } = stepperState(st);
  const meta = order ? getOrderActionMeta(order as Order) : null;

  return (
    <div className="w-full" dir="rtl">
      <div className="flex items-center gap-0.5 w-full min-w-0">
        {CUSTOMER_STEPPER_STEPS.map((step, i) => {
          const done = completed[i];
          const active = !cancelled && i === activeIndex && st !== 'delivered';
          const deliveredDone = st === 'delivered' && done;
          return (
            <div key={step.id} className="flex items-center min-w-0 flex-1">
              <div className="flex flex-col items-center min-w-0 flex-1">
                <div
                  className={[
                    'w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[9px] sm:text-[10px] font-bold border shrink-0',
                    cancelled
                      ? 'bg-[var(--color-surface-muted)] border-[var(--color-line)] text-[var(--color-ink-muted)]'
                      : done || deliveredDone
                        ? 'bg-[var(--color-berry)] border-[var(--color-berry)] text-white'
                        : active
                          ? 'bg-white border-[var(--color-berry)] text-[var(--color-berry)] ring-2 ring-[var(--color-berry)]/30'
                          : 'bg-[var(--color-surface)] border-[var(--color-line)] text-[var(--color-ink-muted)]',
                  ].join(' ')}
                  aria-current={active ? 'step' : undefined}
                >
                  {done || deliveredDone ? '✓' : i + 1}
                </div>
                {!compact && (
                  <span
                    className={[
                      'mt-1 text-[9px] sm:text-[10px] leading-tight text-center truncate max-w-full px-0.5',
                      active ? 'font-bold text-[var(--color-berry)]' : 'text-[var(--color-ink-muted)]',
                    ].join(' ')}
                  >
                    {step.label}
                  </span>
                )}
              </div>
              {i < CUSTOMER_STEPPER_STEPS.length - 1 && (
                <div
                  className={[
                    'h-0.5 flex-1 min-w-[6px] mx-0.5 rounded-full',
                    done || deliveredDone ? 'bg-[var(--color-berry)]' : 'bg-[var(--color-line)]',
                  ].join(' ')}
                />
              )}
            </div>
          );
        })}
      </div>
      {meta && (
        <p
          className={[
            'mt-1.5 text-[10px] sm:text-[11px] font-semibold truncate',
            meta.actionOwner === 'customer'
              ? 'text-[var(--color-berry)]'
              : meta.actionOwner === 'admin'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-[var(--color-ink-muted)]',
          ].join(' ')}
        >
          {meta.actionLabel}
        </p>
      )}
    </div>
  );
}

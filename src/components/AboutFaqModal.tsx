import { useState } from 'react';
import { ChevronDown, ShieldCheck, X } from 'lucide-react';
import type { StoreSettings } from '../types';
import { formatToman } from '../utils/format';

interface AboutFaqModalProps {
  open: boolean;
  initialTab?: 'faq' | 'about' | 'policy' | 'privacy';
  settings: StoreSettings;
  onClose: () => void;
}

const FAQS = [
  {
    q: 'چگونه از اصالت محصولات باربی باش مطمئن شوم؟',
    a: 'تمامی محصولات با بسته‌بندی پلمپ و لیبل حرارتی اصالت ارسال می‌شوند. قبل از باز کردن پلمپ می‌توانید کد روی بسته‌بندی را بررسی کنید و از راهنمای تصویری مجله سایت استفاده نمایید.',
  },
  {
    q: 'ارسال سفارش چقدر زمان می‌برد و هزینه آن چقدر است؟',
    a: 'سفارش‌ها معمولاً طی ۲ تا ۴ روز کاری با پست پیشتاز یا تیپاکس به سراسر کشور ارسال می‌شوند و کد رهگیری مرسوله در بخش پیگیری سفارش سایت ثبت می‌گردد.',
  },
  {
    q: 'چه کسانی نباید بدون مشورت پزشک مصرف کنند؟',
    a: 'بانوان باردار و شیرده، افراد زیر ۱۸ سال و مبتلایان به بیماری‌های قلبی، فشار خون بالا، تیروئید یا مشکلات کلیوی و کبدی نباید بدون نظر پزشک مکمل مصرف کنند.',
  },
  {
    q: 'اگر کالایی مثل لیپوبلک ناموجود بود چگونه مطلع شوم؟',
    a: 'وارد صفحه محصول شوید و شماره تماس خود را در بخش «اطلاع‌رسانی موجود شدن» ثبت کنید تا بلافاصله پس از شارژ انبار با شما تماس گرفته شود.',
  },
  {
    q: 'ثبت سفارش در حال حاضر چگونه انجام می‌شود؟',
    a: 'فعلاً ثبت نهایی سفارش از طریق ارسال لیست اقلام و توضیحات سفارش در واتساپ انجام می‌شود. پس از افزودن محصولات به سبد خرید، متن آماده سفارش را با یک کلیک برای مشاور در واتساپ ارسال کنید.',
  },
];

export function AboutFaqModal({
  open,
  initialTab = 'faq',
  settings,
  onClose,
}: AboutFaqModalProps) {
  const [tab, setTab] = useState<'faq' | 'about' | 'policy' | 'privacy'>(initialTab);
  const [openFaq, setOpenFaq] = useState<number>(0);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-[var(--color-surface)] rounded-xl border border-[var(--color-line)] shadow-2xl p-6 sm:p-8 space-y-6 animate-panel-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-1 p-1 bg-[var(--color-surface-muted)] rounded-lg">
            {[
              { id: 'faq', label: 'سوالات متداول' },
              { id: 'about', label: 'درباره ما' },
              { id: 'policy', label: 'شرایط ارسال و تعویض' },
              { id: 'privacy', label: 'حریم خصوصی' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-[var(--color-canvas)] text-[var(--color-ink)] shadow-xs'
                    : 'text-[var(--color-ink-muted)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[var(--color-surface-muted)] dark:hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {tab === 'faq' && (
          <div className="divide-y divide-[var(--color-line)] dark:divide-[var(--color-line)]">
            {FAQS.map((item, idx) => (
              <div key={idx} className="py-3.5">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-right text-sm font-semibold text-[var(--color-ink)] cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="mt-2.5 text-xs leading-relaxed text-[var(--color-ink-muted)] dark:text-[var(--color-ink-subtle)]">
                    {item.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'about' && (
          <div className="space-y-4 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            <h3 className="text-lg font-bold text-[var(--color-ink)]">
              رویکرد {settings.brandName} به تناسب اندام
            </h3>
            <p>
              باربی باش با هدف ایجاد شفافیت در معرفی مکمل‌های لاغری، مقایسه منصفانه محصولات و ارائه مشاوره واقع‌بینانه فعالیت می‌کند. ما به‌جای وعده‌های اغراق‌آمیز، روی انتخاب آگاهانه بر اساس شرایط بدن، عادات تغذیه، خواب و هیدراتاسیون تمرکز داریم.
            </p>
            <div className="p-4 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-line)] space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[var(--color-berry)]">
                <ShieldCheck className="w-4 h-4" />
                <span>مراحل خرید و پشتیبانی</span>
              </div>
              <p>۱. بررسی مشخصات و مقایسه محصولات یا دریافت پیشنهاد هوشمند بر اساس BMI</p>
              <p>۲. ثبت سفارش و دریافت آنی کد رهگیری اختصاصی (BB-XXXX)</p>
              <p>۳. هماهنگی ارسال و دریافت پشتیبانی مصرف در واتساپ و تلگرام</p>
            </div>
          </div>
        )}

        {tab === 'policy' && (
          <div className="space-y-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
            <p>
              <strong>هزینه ارسال:</strong> هزینه ارسال عادی {formatToman(settings.shippingFee)} است و برای سفارش‌های بالای{' '}
              {formatToman(settings.freeShippingThreshold)} به‌صورت رایگان ارسال می‌شود.
            </p>
            <p>
              <strong>لغو سفارش:</strong> پیش از تحویل بسته به پست، امکان لغو یا اصلاح سفارش از طریق تماس با پشتیبانی وجود دارد.
            </p>
            <p>
              <strong>شرایط تعویض و اصالت:</strong> در صورت مغایرت کالا یا آسیب فیزیکی بسته‌بندی در حین ارسال، طی ۲۴ ساعت پس از تحویل با پشتیبانی تماس بگیرید تا بررسی و تعویض انجام شود.
            </p>
            <p className="text-xs text-[var(--color-ink-subtle)]">
              تذکر قانونی: اطلاعات این وب‌سایت جنبه آموزشی دارد و جایگزین توصیه پزشک یا متخصص تغذیه نیست.
            </p>
          </div>
        )}

        {tab === 'privacy' && (
          <div className="space-y-3 text-sm leading-7 text-[var(--color-ink-muted)]">
            <p className="font-semibold text-[var(--color-ink)]">حریم خصوصی و حفاظت از داده‌ها</p>
            <p>
              اطلاعات تماس و آدرس شما فقط برای پردازش سفارش، پیگیری ارسال و پشتیبانی استفاده می‌شود و در اختیار شخص ثالث قرار نمی‌گیرد، مگر در موارد الزام قانونی.
            </p>
            <p>
              شماره تلفن ثبت‌شده برای «اطلاع‌رسانی موجود شدن» صرفاً برای همان محصول استفاده می‌شود و می‌توانید با پشتیبانی درخواست حذف آن را بدهید.
            </p>
            <p>
              کوکی‌ها و آمار بازدید (در صورت فعال بودن Analytics) برای بهبود تجربه کاربری جمع‌آوری می‌شوند و هویت شما را افشا نمی‌کنند.
            </p>
            <p className="text-xs text-[var(--color-ink-subtle)]">
              برای حذف کامل داده‌های خود با شماره پشتیبانی یا واتساپ فروشگاه تماس بگیرید.
            </p>
          </div>
        )}

      </div>
    </div>
  );
}

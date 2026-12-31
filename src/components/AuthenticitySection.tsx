import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';

interface AuthenticitySectionProps {
  onOpenPolicy: (tab: 'about' | 'faq' | 'policy') => void;
}

const EDITORIAL_IMAGE = '/images/banners/authenticity.webp';

const PILLARS = [
  {
    num: '۰۱',
    title: 'اصالت قابل بررسی و بسته‌بندی پلمپ',
    desc: 'تمامی اقلام با پلمپ کارخانه، لیبل اصالت و امکان بررسی تاریخ تولید و انقضا پیش از باز کردن ارسال می‌شوند.',
  },
  {
    num: '۰۲',
    title: 'شفافیت واقعی در معرفی ترکیبات',
    desc: 'در صفحه هر محصول مزایا، ترکیبات، روش مصرف و نکات احتیاطی به‌صورت روشن و بدون وعده‌های اغراق‌آمیز درج شده است.',
  },
  {
    num: '۰۳',
    title: 'مقایسه منصفانه پیش از خرید',
    desc: 'با ابزار مقایسه کنار هم و مشاور هوشمند رایگان، انتخاب خود را بر اساس شرایط بدن و هدف واقعی انجام دهید.',
  },
  {
    num: '۰۴',
    title: 'پشتیبانی مستقیم و پیگیری کد رهگیری',
    desc: 'بلافاصله پس از ثبت سفارش کد رهگیری اختصاصی دریافت می‌کنید و تیم پشتیبانی در واتساپ و تلگرام همراه شماست.',
  },
];

export function AuthenticitySection({ onOpenPolicy }: AuthenticitySectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl overflow-hidden bg-[var(--color-surface)] border border-[var(--color-line)]">
        {/* Editorial botanical photograph */}
        <div className="lg:col-span-5 relative min-h-[280px] lg:min-h-[460px] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)]">
          {!imgFailed ? (
            <img
              src={EDITORIAL_IMAGE}
              alt="اصالت و شفافیت در انتخاب مکمل‌های گیاهی باربی باش"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[var(--color-surface-muted)] to-[var(--color-line)]" />
          )}
        </div>

        {/* Clean editorial checklist */}
        <div className="lg:col-span-7 p-7 sm:p-11 lg:p-14 flex flex-col justify-center gap-7">
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[var(--color-berry)]">
              استاندارد شفافیت باربی باش
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] leading-snug text-balance">
              چرا خریداران با خیال راحت از ما انتخاب می‌کنند؟
            </h2>
          </div>

          <div className="divide-y divide-[var(--color-berry-soft)] dark:divide-[var(--color-line)] border-y border-[var(--color-berry-soft)] dark:border-[var(--color-line)]">
            {PILLARS.map((item) => (
              <div key={item.num} className="py-4 flex items-start gap-5">
                <span className="font-serif text-xl text-[var(--color-champagne)] shrink-0 pt-0.5 tabular-nums">
                  {item.num}
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[var(--color-ink)]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[var(--color-ink-muted)] dark:text-[var(--color-ink-subtle)] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <button
              type="button"
              onClick={() => onOpenPolicy('policy')}
              className="text-xs sm:text-sm font-semibold text-[var(--color-berry)] inline-flex items-center gap-2 hover:underline cursor-pointer"
            >
              <span>مطالعه شرایط ارسال و ضمانت</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('faq')}
              className="text-xs sm:text-sm font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
            >
              پرسش‌های متداول
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

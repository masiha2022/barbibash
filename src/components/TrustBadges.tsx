import { ShieldCheck, Truck, MessageCircle, Award, Lock } from 'lucide-react';

/**
 * نشان‌های اعتماد — نسخه تقویت‌شده
 * قابل استفاده در Hero، صفحه محصول و فوتر
 */
export function TrustBadges({ compact = false }: { compact?: boolean }) {
  const items = [
    {
      icon: ShieldCheck,
      title: 'ضمانت اصالت',
      desc: 'پلمپ کارخانه + لیبل معتبر',
    },
    {
      icon: Truck,
      title: 'ارسال سریع',
      desc: 'رایگان بالای ۵ میلیون تومان',
    },
    {
      icon: MessageCircle,
      title: 'مشاوره رایگان',
      desc: 'پاسخگویی در واتساپ',
    },
    {
      icon: Award,
      title: 'محصولات وارداتی',
      desc: 'از برندهای معتبر جهانی',
    },
    {
      icon: Lock,
      title: 'خرید امن',
      desc: 'اطلاعات شما محفوظ است',
    },
  ];

  if (compact) {
    return (
      <div className="flex flex-wrap justify-center gap-3 text-xs text-[var(--color-ink-muted)]">
        {items.slice(0, 4).map((item) => (
          <div key={item.title} className="flex items-center gap-1.5 bg-[var(--color-surface)]/70 px-2.5 py-1.5 rounded-full border border-[var(--color-line)]">
            <item.icon className="w-3.5 h-3.5 text-[var(--color-berry)]" />
            <span>{item.title}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {items.map((item) => (
        <div
          key={item.title}
          className="flex flex-col items-center text-center p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-line)] shadow-sm"
        >
          <div className="w-11 h-11 rounded-full bg-[var(--color-surface-muted)] flex items-center justify-center mb-3">
            <item.icon className="w-5 h-5 text-[var(--color-berry)]" />
          </div>
          <h4 className="font-semibold text-[var(--color-ink)] text-sm mb-1">{item.title}</h4>
          <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{item.desc}</p>
        </div>
      ))}
    </div>
  );
}

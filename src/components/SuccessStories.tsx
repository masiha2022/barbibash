/**
 * بخش اعتماد مشتریان با ادعاهای کاهش وزن (متن بازاریابی قابل‌ویرایش)
 */
import { memo } from 'react';
import { Star } from 'lucide-react';

export type SuccessStory = {
  id: string;
  name: string;
  role: string;
  quote: string;
  kg?: number;
  months?: number;
};

export const DEFAULT_SUCCESS_STORIES: SuccessStory[] = [
  {
    id: 's1',
    name: 'محمد',
    role: 'علاقه‌مند تناسب اندام',
    quote:
      'با مشاوره باربی باش و مصرف منظم مکمل، در کمتر از ۶ ماه توانستم بیشتر از ۳۰ کیلوگرم وزن کم کنم و احساس سبکی بیشتری دارم.',
    kg: 30,
    months: 6,
  },
  {
    id: 's2',
    name: 'فرزانه',
    role: 'کارمند',
    quote:
      'از لاغر شدن ناامید شده بودم؛ با راهنمایی تیم و مکمل‌های اورجینال باربی باش حدود ۱۵ کیلو وزن کم کردم و اشتهایم کنترل شد.',
    kg: 15,
    months: 4,
  },
  {
    id: 's3',
    name: 'سارا',
    role: 'مادر خانه‌دار',
    quote:
      'دنبال مسیر بدون عوارض و بدون بازگشت وزن بودم. با برنامه مصرف و پشتیبانی واتساپ، سایز شکم و پهلو برایم جمع‌تر شد.',
    kg: 12,
    months: 3,
  },
];

export const SuccessStories = memo(function SuccessStories({
  stories = DEFAULT_SUCCESS_STORIES,
  brandName = 'باربی باش',
}: {
  stories?: SuccessStory[];
  brandName?: string;
}) {
  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-10 space-y-6">
      <div className="space-y-1.5 text-center sm:text-right">
        <p className="text-xs font-medium text-[var(--color-berry)]">اعتماد مشتریان</p>
        <h2 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] dark:text-[#FDF2F6]">
          نتایج واقعی خریداران {brandName}
        </h2>
        <p className="text-xs text-[var(--color-ink-muted)] dark:text-[#C0B1B8] max-w-2xl">
          بدون عوارض آزاردهنده · تمرکز روی کاهش وزن پایدار و بدون بازگشت · پشتیبانی تا ثبت سفارش در واتساپ
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        {stories.map((s) => (
          <figure
            key={s.id}
            className="rounded-2xl border border-[var(--color-line)] dark:border-[#3A2233] bg-[var(--color-surface)] dark:bg-[#1E111A] p-5 flex flex-col gap-3"
          >
            <div className="flex items-center gap-0.5 text-[#B88428]" aria-hidden>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-current" />
              ))}
            </div>
            {(s.kg || s.months) && (
              <p className="text-sm font-extrabold text-[var(--color-berry)]">
                {s.kg ? `${s.kg} کیلو کاهش وزن` : ''}
                {s.kg && s.months ? ' · ' : ''}
                {s.months ? `حدود ${s.months} ماه` : ''}
              </p>
            )}
            <blockquote className="text-sm leading-7 text-[#473B41] dark:text-[#C0B1B8] flex-1">
              «{s.quote}»
            </blockquote>
            <figcaption className="text-xs text-[var(--color-ink-subtle)]">
              <span className="font-bold text-[var(--color-ink)] dark:text-white">{s.name}</span>
              {s.role ? ` · ${s.role}` : ''}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
});

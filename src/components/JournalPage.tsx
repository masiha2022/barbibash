import { ArrowRight } from 'lucide-react';
import type { Article } from '../types';
import { formatDateFa, toPersianDigits } from '../utils/format';

interface JournalPageProps {
  articles: Article[];
  onOpenArticle: (article: Article) => void;
  onBack: () => void;
}

export function JournalPage({ articles, onOpenArticle, onBack }: JournalPageProps) {
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] dark:bg-[#150B13]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-sm text-[var(--color-ink-muted)] dark:text-[#C0B1B8] hover:text-[var(--color-berry)] mb-2"
            >
              <ArrowRight className="w-4 h-4" aria-hidden />
              بازگشت به فروشگاه
            </button>
            <p className="text-xs font-medium text-[var(--color-ink-muted)] dark:text-[#C0B1B8]">مجله سلامت و سبک زندگی</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] dark:text-[#FDF2F6]">همه مقالات</h1>
            <p className="text-sm text-[var(--color-ink-muted)] dark:text-[#C0B1B8] max-w-xl leading-relaxed">
              آرشیو کامل مطالب آموزشی. مقالات از پنل ادمین مدیریت می‌شوند؛ با انتشار مطلب جدید، همین‌جا ظاهر می‌شود.
            </p>
          </div>
          <p className="text-xs text-[var(--color-ink-subtle)] tabular-nums shrink-0">
            {toPersianDigits(articles.length)} مطلب
          </p>
        </div>

        {articles.length === 0 ? (
          <p className="text-sm text-[var(--color-ink-muted)] py-16 text-center">هنوز مقاله‌ای منتشر نشده است.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((article) => (
              <button
                key={article.id}
                type="button"
                onClick={() => onOpenArticle(article)}
                className="text-right rounded-xl bg-[var(--color-surface)] dark:bg-[#1E111A] border border-[var(--color-line)] dark:border-[#3A2233] hover:border-[#D6C6C2] dark:hover:border-[#4A3944] transition-colors flex flex-col overflow-hidden cursor-pointer group"
              >
                {article.imageUrl && (
                  <div className="aspect-[16/10] w-full bg-[#FFFFFF] dark:bg-[#241B21] overflow-hidden border-b border-[var(--color-line)] dark:border-[#3A2233]">
                    <img
                      src={article.imageUrl}
                      alt={article.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-ink-subtle)]">
                    <span>
                      {article.category} · {article.readTime}
                    </span>
                    <span>{formatDateFa(article.publishedAt)}</span>
                  </div>
                  <h2 className="text-base font-bold text-[var(--color-ink)] dark:text-white leading-snug line-clamp-2 group-hover:text-[var(--color-berry)] transition-colors">
                    {article.title}
                  </h2>
                  <p className="text-xs text-[var(--color-ink-muted)] dark:text-[#C0B1B8] leading-relaxed line-clamp-3 flex-1">
                    {article.excerpt}
                  </p>
                  <span className="text-xs font-semibold text-[var(--color-berry)]">مطالعه مقاله ←</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

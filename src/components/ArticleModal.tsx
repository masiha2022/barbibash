import { X } from 'lucide-react';
import type { Article } from '../types';
import { formatDateFa } from '../utils/format';

interface ArticleModalProps {
  article: Article | null;
  onClose: () => void;
}

export function ArticleModal({ article, onClose }: ArticleModalProps) {
  if (!article) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-modal-title"
    >
      <article
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-xl border border-[#F1DBE4] shadow-2xl p-6 sm:p-10 space-y-6 animate-panel-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#F1DBE4] pb-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#6C4F5E]">
              <span>{article.category}</span>
              <span aria-hidden="true">·</span>
              <span>{article.readTime}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDateFa(article.publishedAt)}</span>
            </div>
            <h2 id="article-modal-title" className="text-xl sm:text-2xl font-bold text-[#2A1320] leading-snug text-balance">
              {article.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن مقاله"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#FBEBF2] shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {article.imageUrl && (
          <div className="w-full aspect-[16/9] rounded-lg overflow-hidden bg-[#FFFFFF] border border-[#F1DBE4]">
            <img
              src={article.imageUrl}
              alt={article.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <p className="text-[15px] font-medium text-[#473B41] leading-relaxed">{article.excerpt}</p>

        <div className="space-y-4 text-[15px] leading-[1.9] text-[#473B41]">
          {article.content.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        <div className="pt-5 border-t border-[#F1DBE4] flex justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={async () => {
              const url = `${window.location.origin}/?article=${encodeURIComponent(article.id)}`;
              try {
                if (navigator.share) {
                  await navigator.share({ title: article.title, text: article.excerpt, url });
                } else {
                  await navigator.clipboard.writeText(url);
                  alert('لینک مقاله کپی شد.');
                }
              } catch {
                try {
                  await navigator.clipboard.writeText(url);
                  alert('لینک مقاله کپی شد.');
                } catch {
                  // ignore
                }
              }
            }}
            className="px-5 py-2.5 rounded-lg border border-[#F1DBE4] text-xs font-semibold text-[#C62872] hover:bg-[#FFF7FA] cursor-pointer"
          >
            اشتراک‌گذاری لینک
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg border border-[#F1DBE4] text-xs font-semibold text-[#2A1320] hover:bg-[#FFF7FA] cursor-pointer"
          >
            بستن و بازگشت
          </button>
        </div>
      </article>
    </div>
  );
}

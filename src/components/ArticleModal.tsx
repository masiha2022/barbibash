import { X } from 'lucide-react';
import type { Article, Product } from '../types';
import { formatDateFa, formatToman, toPersianDigits } from '../utils/format';

interface ArticleModalProps {
  article: Article | null;
  products?: Product[];
  onClose: () => void;
  onOpenProduct?: (product: Product) => void;
}

function pickRelatedProducts(article: Article, products: Product[], limit = 3): Product[] {
  if (!products.length) return [];
  const hay = `${article.title} ${article.excerpt} ${(article.content || []).join(' ')}`.toLowerCase();
  const scored = products
    .filter((p) => p.published !== false)
    .map((p) => {
      let score = 0;
      const name = p.name.toLowerCase();
      if (hay.includes(name) || name.split(' ').some((w) => w.length > 3 && hay.includes(w))) score += 5;
      (p.keywords || []).forEach((k) => {
        if (k && hay.includes(k.toLowerCase())) score += 2;
      });
      const tags = Array.isArray(p.tags) ? p.tags : p.tag ? [p.tag] : [];
      if (tags.includes('پرفروش')) score += 1;
      if (p.featured) score += 1;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.price - b.p.price);
  const picked = scored.slice(0, limit).map((x) => x.p);
  if (picked.length >= limit) return picked;
  const rest = products
    .filter((p) => p.published !== false && !picked.some((x) => x.id === p.id))
    .filter((p) => p.featured || (p.tags || []).includes('پرفروش') || p.tag === 'پرفروش')
    .slice(0, limit - picked.length);
  return [...picked, ...rest].slice(0, limit);
}

export function ArticleModal({ article, products = [], onClose, onOpenProduct }: ArticleModalProps) {
  if (!article) return null;
  const related = pickRelatedProducts(article, products, 3);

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

        {related.length > 0 && (
          <div className="pt-4 border-t border-[#F1DBE4] space-y-3">
            <p className="text-sm font-bold text-[#2A1320]">محصولات مرتبط با این مطلب</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {related.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProduct?.(p)}
                  className="text-right p-3 rounded-xl border border-[#F1DBE4] hover:border-[#C62872] hover:bg-[#FFF7FA] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#2A1320] line-clamp-2">{p.name}</p>
                  <p className="text-[11px] text-[#C62872] mt-1 font-bold">{formatToman(p.price)}</p>
                </button>
              ))}
            </div>
          </div>
        )}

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

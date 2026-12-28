import { ArrowRight, X } from 'lucide-react';
import type { Article, Product } from '../types';
import { formatDateFa, formatToman } from '../utils/format';
import { articlePath, productPath } from '../utils/routes';
import {
  findProductLinksInText,
  findRelatedArticles,
  linkifyParagraph,
} from '../utils/internalLinks';

interface ArticleModalProps {
  article: Article | null;
  products?: Product[];
  articles?: Article[];
  onClose: () => void;
  onOpenProduct?: (product: Product) => void;
  onOpenArticle?: (article: Article) => void;
  /** modal = لایه | page = صفحه مستقل */
  presentation?: 'modal' | 'page';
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

export function ArticleModal({
  article,
  products = [],
  articles = [],
  onClose,
  onOpenProduct,
  onOpenArticle,
  presentation = 'modal',
}: ArticleModalProps) {
  if (!article) return null;
  const related = pickRelatedProducts(article, products, 3);
  const fullText = `${article.title} ${article.excerpt} ${(article.content || []).join(' ')}`;
  const textProductHits = findProductLinksInText(fullText, products, 5);
  const relatedArticles = findRelatedArticles(article, articles, 4);
  const linkedIds = new Set<string>();

  const isPage = presentation === 'page';
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${articlePath(article.id)}`
      : articlePath(article.id);

  const body = (
    <article
      className={
        isPage
          ? 'w-full bg-white dark:bg-[#1E111A] rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] overflow-hidden'
          : 'w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white dark:bg-[#1E111A] rounded-2xl shadow-2xl border border-[#F1DBE4] dark:border-[#3A2233] relative'
      }
      onClick={isPage ? undefined : (e) => e.stopPropagation()}
    >
      {!isPage && (
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 left-3 z-10 p-1.5 rounded-full bg-white/90 border border-[#F1DBE4] hover:bg-[#FFF7FA]"
          aria-label="بستن"
        >
          <X className="w-4 h-4 text-[#6C4F5E]" />
        </button>
      )}

      <div className="p-5 sm:p-8 space-y-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8E6E7F]">
            <span>{article.category}</span>
            <span>·</span>
            <span>{article.readTime}</span>
            <span>·</span>
            <span>{formatDateFa(article.publishedAt)}</span>
          </div>
          <h1
            id="article-modal-title"
            className="text-xl sm:text-2xl font-bold text-[#2A1320] dark:text-[#FDF2F6] leading-snug text-balance"
          >
            {article.title}
          </h1>
        </div>

        {article.imageUrl && (
          <div className="aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#FFF7FA] dark:bg-[#241B21]">
            <img
              src={article.imageUrl}
              alt={article.title}
              className="w-full h-full object-cover"
              loading="eager"
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        <p className="text-[15px] font-medium text-[#473B41] dark:text-[#C0B1B8] leading-relaxed">
          {article.excerpt}
        </p>

        <div className="space-y-4 text-[15px] leading-[1.9] text-[#473B41] dark:text-[#C0B1B8]">
          {(article.content || []).map((para, idx) => {
            const parts = linkifyParagraph(para, products, linkedIds);
            return (
              <p key={idx}>
                {parts.map((part, i) =>
                  part.href ? (
                    <button
                      key={i}
                      type="button"
                      className="text-[#C62872] font-semibold underline-offset-2 hover:underline cursor-pointer"
                      onClick={() => {
                        const p = products.find((x) => productPath(x.id) === part.href);
                        if (p) onOpenProduct?.(p);
                      }}
                    >
                      {part.text}
                    </button>
                  ) : (
                    <span key={i}>{part.text}</span>
                  )
                )}
              </p>
            );
          })}
        </div>

        {textProductHits.length > 0 && (
          <div className="pt-2 flex flex-wrap gap-2">
            <span className="text-[11px] text-[#8E6E7F] w-full">محصولات اشاره‌شده در مطلب:</span>
            {textProductHits.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  const p = products.find((x) => x.id === h.id);
                  if (p) onOpenProduct?.(p);
                }}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold border border-[#F1DBE4] dark:border-[#3A2233] text-[#C62872] hover:bg-[#FFF7FA] cursor-pointer"
              >
                {h.label}
              </button>
            ))}
          </div>
        )}

        {related.length > 0 && (
          <div className="pt-4 border-t border-[#F1DBE4] dark:border-[#3A2233] space-y-3">
            <p className="text-sm font-bold text-[#2A1320] dark:text-white">محصولات مرتبط با این مطلب</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {related.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProduct?.(p)}
                  className="text-right p-3 rounded-xl border border-[#F1DBE4] dark:border-[#3A2233] hover:border-[#C62872] hover:bg-[#FFF7FA] dark:hover:bg-[#241B21] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#2A1320] dark:text-white line-clamp-2">{p.name}</p>
                  <p className="text-[11px] text-[#C62872] mt-1 font-bold">{formatToman(p.price)}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {relatedArticles.length > 0 && (
          <div className="pt-4 border-t border-[#F1DBE4] dark:border-[#3A2233] space-y-3">
            <p className="text-sm font-bold text-[#2A1320] dark:text-white">مقالات مرتبط</p>
            <ul className="space-y-2">
              {relatedArticles.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const a = articles.find((x) => x.id === h.id);
                      if (a) onOpenArticle?.(a);
                    }}
                    className="text-right text-sm text-[#C62872] hover:underline cursor-pointer"
                  >
                    {h.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-5 border-t border-[#F1DBE4] dark:border-[#3A2233] flex justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={async () => {
              try {
                if (navigator.share) {
                  await navigator.share({ title: article.title, text: article.excerpt, url: shareUrl });
                } else {
                  await navigator.clipboard.writeText(shareUrl);
                  alert('لینک مقاله کپی شد.');
                }
              } catch {
                try {
                  await navigator.clipboard.writeText(shareUrl);
                  alert('لینک مقاله کپی شد.');
                } catch {
                  // ignore
                }
              }
            }}
            className="px-5 py-2.5 rounded-lg border border-[#F1DBE4] dark:border-[#3A2233] text-xs font-semibold text-[#C62872] hover:bg-[#FFF7FA] cursor-pointer"
          >
            اشتراک‌گذاری لینک
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg border border-[#F1DBE4] dark:border-[#3A2233] text-xs font-semibold text-[#2A1320] dark:text-white hover:bg-[#FFF7FA] cursor-pointer"
          >
            {isPage ? 'بازگشت به مجله' : 'بستن و بازگشت'}
          </button>
        </div>
      </div>
    </article>
  );

  if (isPage) {
    return (
      <div className="min-h-screen bg-[#FFF7FA] dark:bg-[#150B13] animate-fade-in">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 text-sm text-[#6C4F5E] dark:text-[#C0B1B8] hover:text-[#C62872]"
            >
              <ArrowRight className="w-4 h-4" aria-hidden />
              بازگشت
            </button>
            <nav className="text-[11px] text-[#8E6E7F] truncate" aria-label="مسیر صفحه">
              <a href="/" className="hover:text-[#C62872]" onClick={(e) => { e.preventDefault(); onClose(); }}>
                فروشگاه
              </a>
              <span className="mx-1.5">/</span>
              <a href="/journal" className="hover:text-[#C62872]" onClick={(e) => { e.preventDefault(); onClose(); }}>
                مجله
              </a>
              <span className="mx-1.5">/</span>
              <span className="text-[#2A1320] dark:text-[#FDF2F6]">{article.title}</span>
            </nav>
          </div>
          {body}
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-modal-title"
    >
      {body}
    </div>
  );
}

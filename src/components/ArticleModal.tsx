import { ArrowRight, X } from 'lucide-react';
import type { Article, Product } from '../types';
import { formatDateFa, formatToman } from '../utils/format';
import { articlePath, productPath } from '../utils/routes';
import {
  findProductLinksInText,
  findRelatedArticles,
  linkifyParagraph,
} from '../utils/internalLinks';
import { Breadcrumb } from './Breadcrumb';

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
          ? 'w-full bg-[var(--color-surface)] rounded-xl border border-[var(--color-line)] overflow-hidden'
          : 'w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-[var(--color-surface)] rounded-2xl shadow-2xl border border-[var(--color-line)] relative'
      }
      onClick={isPage ? undefined : (e) => e.stopPropagation()}
    >
      {!isPage && (
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 left-3 z-10 p-1.5 rounded-full bg-white/90 border border-[var(--color-line)] hover:bg-[var(--color-surface-muted)]"
          aria-label="بستن"
        >
          <X className="w-4 h-4 text-[var(--color-ink-muted)]" />
        </button>
      )}

      <div className="p-5 sm:p-8 space-y-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-ink-subtle)]">
            <span>{article.category}</span>
            <span>·</span>
            <span>{article.readTime}</span>
            <span>·</span>
            <span>{formatDateFa(article.publishedAt)}</span>
          </div>
          <h1
            id="article-modal-title"
            className="text-xl sm:text-2xl font-bold text-[var(--color-ink)] leading-snug text-balance"
          >
            {article.title}
          </h1>
        </div>

        {article.imageUrl && (
          <div className="aspect-[16/9] w-full overflow-hidden rounded-xl bg-[var(--color-surface-muted)]">
            <img
              src={article.imageUrl}
              alt={article.title}
              className="w-full h-full object-cover"
              loading="eager"
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        <p className="text-[15px] font-medium text-[var(--color-ink-muted)] dark:text-[var(--color-ink-muted)] leading-relaxed">
          {article.excerpt}
        </p>

        <div className="space-y-4 text-[15px] leading-[1.9] text-[var(--color-ink-muted)] dark:text-[var(--color-ink-muted)]">
          {(article.content || []).map((para, idx) => {
            const parts = linkifyParagraph(para, products, linkedIds);
            return (
              <p key={idx}>
                {parts.map((part, i) =>
                  part.href ? (
                    <button
                      key={i}
                      type="button"
                      className="text-[var(--color-berry)] font-semibold underline-offset-2 hover:underline cursor-pointer"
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
            <span className="text-[11px] text-[var(--color-ink-subtle)] w-full">محصولات اشاره‌شده در مطلب:</span>
            {textProductHits.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  const p = products.find((x) => x.id === h.id);
                  if (p) onOpenProduct?.(p);
                }}
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold border border-[var(--color-line)] text-[var(--color-berry)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
              >
                {h.label}
              </button>
            ))}
          </div>
        )}

        {related.length > 0 && (
          <div className="pt-4 border-t border-[var(--color-line)] space-y-3">
            <p className="text-sm font-bold text-[var(--color-ink)]">محصولات مرتبط با این مطلب</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {related.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenProduct?.(p)}
                  className="text-right p-3 rounded-xl border border-[var(--color-line)] hover:border-[var(--color-berry)] hover:bg-[var(--color-surface-muted)] dark:hover:bg-[var(--color-surface-muted)] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[var(--color-ink)] line-clamp-2">{p.name}</p>
                  <p className="text-[11px] text-[var(--color-berry)] mt-1 font-bold">{formatToman(p.price)}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {relatedArticles.length > 0 && (
          <div className="pt-4 border-t border-[var(--color-line)] space-y-3">
            <p className="text-sm font-bold text-[var(--color-ink)]">مقالات مرتبط</p>
            <ul className="space-y-2">
              {relatedArticles.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const a = articles.find((x) => x.id === h.id);
                      if (a) onOpenArticle?.(a);
                    }}
                    className="text-right text-sm text-[var(--color-berry)] hover:underline cursor-pointer"
                  >
                    {h.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-5 border-t border-[var(--color-line)] flex justify-between gap-3 flex-wrap">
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
            className="px-5 py-2.5 rounded-lg border border-[var(--color-line)] text-xs font-semibold text-[var(--color-berry)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            اشتراک‌گذاری لینک
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg border border-[var(--color-line)] text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
          >
            {isPage ? 'بازگشت به مجله' : 'بستن و بازگشت'}
          </button>
        </div>
      </div>
    </article>
  );

  if (isPage) {
    return (
      <div className="min-h-screen bg-[var(--color-surface-muted)] dark:bg-[var(--color-canvas)] animate-fade-in">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-berry)] cursor-pointer order-2 sm:order-1"
            >
              <ArrowRight className="w-4 h-4" aria-hidden />
              بازگشت
            </button>
            <Breadcrumb
              className="order-1 sm:order-2"
              items={[
                { label: 'فروشگاه', href: '/', onClick: onClose },
                { label: 'مجله', href: '/journal', onClick: onClose },
                { label: article.title, current: true },
              ]}
            />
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

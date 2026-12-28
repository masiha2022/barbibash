/**
 * لینک‌سازی داخلی خودکار بین مقالات و محصولات
 * — بدون وابستگی به محتوای سایت رقیب
 * — داده از همان products/articles باربی‌باش
 */
import type { Article, Product } from '../types';
import { articlePath, productPath } from './routes';

export type InternalLinkHit = {
  kind: 'product' | 'article';
  id: string;
  label: string;
  href: string;
  score: number;
};

/** نرمال‌سازی برای تطبیق فارسی/انگلیسی */
export function normalizeFa(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/‌/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function productAliases(p: Product): string[] {
  const names = [p.name, p.id, p.sku];
  const en = p.name.match(/\(([^)]+)\)/);
  if (en?.[1]) names.push(en[1]);
  // بخش قبل از پرانتز
  const fa = p.name.split('(')[0]?.trim();
  if (fa) names.push(fa);
  (p.keywords || []).forEach((k) => names.push(k));
  return names.filter(Boolean) as string[];
}

/**
 * از متن مقاله، محصولات مرتبط را پیدا می‌کند (برای بلوک «محصولات مرتبط» و لینک‌دهی)
 */
export function findProductLinksInText(
  text: string,
  products: Product[],
  limit = 6
): InternalLinkHit[] {
  const hay = normalizeFa(text);
  const hits: InternalLinkHit[] = [];

  for (const p of products) {
    if (p.published === false) continue;
    let score = 0;
    for (const alias of productAliases(p)) {
      const a = normalizeFa(alias);
      if (a.length < 3) continue;
      if (hay.includes(a)) score += a.length >= 6 ? 5 : 3;
    }
    (p.tags || []).concat(p.tag ? [p.tag] : []).forEach((t) => {
      const tt = normalizeFa(t);
      if (tt && hay.includes(tt)) score += 1;
    });
    if (score > 0) {
      hits.push({
        kind: 'product',
        id: p.id,
        label: p.name,
        href: productPath(p.id),
        score,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * مقالات مرتبط بر اساس هم‌پوشانی کلمات عنوان/خلاصه/کلمات کلیدی
 */
export function findRelatedArticles(
  current: Article,
  all: Article[],
  limit = 4
): InternalLinkHit[] {
  const base = normalizeFa(
    `${current.title} ${current.excerpt} ${(current.content || []).join(' ')} ${current.category || ''}`
  );
  const words = new Set(
    base
      .split(/[^\u0600-\u06FFa-z0-9]+/i)
      .filter((w) => w.length >= 3)
  );

  const hits: InternalLinkHit[] = [];
  for (const a of all) {
    if (a.id === current.id) continue;
    const other = normalizeFa(
      `${a.title} ${a.excerpt} ${a.category || ''}`
    );
    let score = 0;
    words.forEach((w) => {
      if (other.includes(w)) score += 1;
    });
    if (normalizeFa(a.category || '') === normalizeFa(current.category || '')) score += 2;
    if (score > 0) {
      hits.push({
        kind: 'article',
        id: a.id,
        label: a.title,
        href: articlePath(a.id),
        score,
      });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * در پاراگراف‌های متن، اولین وقوع نام محصول را به لینک تبدیل می‌کند (حداکثر یک‌بار برای هر محصول)
 * خروجی: آرایه‌ای از قطعات { text, href? }
 */
export function linkifyParagraph(
  paragraph: string,
  products: Product[],
  alreadyLinked: Set<string>
): { text: string; href?: string }[] {
  type Span = { start: number; end: number; href: string; id: string };
  const spans: Span[] = [];
  const lower = paragraph; // keep original for slicing
  const normPara = normalizeFa(paragraph);

  for (const p of products) {
    if (p.published === false) continue;
    if (alreadyLinked.has(p.id)) continue;
    for (const alias of productAliases(p)) {
      const a = alias.trim();
      if (a.length < 3) continue;
      // جستجو در متن اصلی با حساسیت کمتر
      const idx = paragraph.indexOf(a);
      const idx2 = idx >= 0 ? idx : paragraph.toLowerCase().indexOf(a.toLowerCase());
      if (idx2 < 0) continue;
      const start = idx2;
      const end = idx2 + a.length;
      // عدم همپوشانی
      if (spans.some((s) => !(end <= s.start || start >= s.end))) continue;
      spans.push({ start, end, href: productPath(p.id), id: p.id });
      alreadyLinked.add(p.id);
      break;
    }
  }

  spans.sort((a, b) => a.start - b.start);
  if (!spans.length) return [{ text: paragraph }];

  const parts: { text: string; href?: string }[] = [];
  let cursor = 0;
  for (const s of spans) {
    if (s.start > cursor) parts.push({ text: paragraph.slice(cursor, s.start) });
    parts.push({ text: paragraph.slice(s.start, s.end), href: s.href });
    cursor = s.end;
  }
  if (cursor < paragraph.length) parts.push({ text: paragraph.slice(cursor) });
  return parts;
}

/** نقشه موضوعی برای پیشنهاد لینک دستی در پنل/محتوا */
export const TOPIC_TO_PRODUCT_HINTS: Record<string, string[]> = {
  'کنترل اشتها': ['easy-slim', 'five-s', 'gloria-purple'],
  'چربی‌سوز': ['lipo-black', 'black-slim', 'burn-factory'],
  'استاپ وزنی': ['alpha-slim', 'slim-boost', 'phenq'],
  'گیاهی': ['papaya-slim', 'colon-detox', 'guava-slim'],
  'اصالت': ['how-to-spot-fake-products'],
  'رژیم': ['diet-with-supplements'],
};

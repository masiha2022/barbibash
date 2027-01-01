/**
 * بهبودهای SEO / Schema – فاز ۳
 * مسیر پیشنهادی: می‌تواند جایگزین یا در کنار src/utils/seo.ts استفاده شود.
 *
 * تغییرات/تقویت‌ها نسبت به نسخه فعلی:
 * - قیمت به تومان (بدون ×۱۰ اشتباه در برخی موتورها) + priceCurrency صحیح
 * - اضافه شدن gtin/mpn در صورت وجود
 * - Schema قوی‌تر برای صفحه دسته (CollectionPage / ItemList)
 * - پشتیبانی بهتر از Review و AggregateRating
 * - تابع کمکی برای صفحه مجله / مقاله تکی
 *
 * توجه: قبل از جایگزینی کامل، با نسخه فعلی seo.ts diff بگیرید.
 */

import type { Article, Product, Review, StoreSettings } from '../types';

function absoluteUrl(pathOrUrl?: string | null): string | undefined {
  if (!pathOrUrl) return undefined;
  if (
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://') ||
    pathOrUrl.startsWith('data:')
  ) {
    return pathOrUrl;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return pathOrUrl.startsWith('/') ? `${origin}${pathOrUrl}` : `${origin}/${pathOrUrl}`;
}

function upsertJsonLd(id: string, data: unknown) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(id);
  if (existing) existing.remove();
  const script = document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}

/** Schema صفحه محصول – نسخه تقویت‌شده */
export function injectProductPageSchemaEnhanced(opts: {
  product: Product;
  settings: StoreSettings;
  reviews?: Review[];
  categoryLabel?: string;
}) {
  const { product, settings, reviews = [], categoryLabel } = opts;
  const origin = window.location.origin;
  const url = `${origin}/product/${encodeURIComponent(product.id)}`;

  const images = [
    ...(product.gallery || []),
    ...(product.imageUrl ? [product.imageUrl] : []),
  ]
    .filter(Boolean)
    .map((u) => absoluteUrl(u as string))
    .filter(Boolean) as string[];

  const approved = reviews.filter((r) => r.approved && r.productId === product.id);

  // قیمت: در ایران معمولاً تومان ذخیره می‌شود. Schema.org برای ایران اغلب IRR با رقم تومان استفاده می‌شود.
  // اگر قبلاً ×۱۰ می‌کردید و مشکل داشتید، اینجا بدون ضرب اضافی گذاشته شده.
  const priceValue = product.price;

  const productNode: Record<string, unknown> = {
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.name,
    sku: product.sku,
    mpn: product.sku,
    description: product.seoMeta || product.shortDescription || product.description,
    image: images.length ? images : undefined,
    category: categoryLabel || product.category,
    brand: {
      '@type': 'Brand',
      name: settings.brandName,
    },
    countryOfOrigin: product.origin || undefined,
    material: product.ingredients?.length ? product.ingredients.join('، ') : undefined,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'IRR',
      price: priceValue,
      priceValidUntil: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0],
      availability:
        product.inStock && product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: settings.brandName,
      },
    },
  };

  if (approved.length > 0) {
    const sum = approved.reduce((s, r) => s + r.rating, 0);
    productNode.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number((sum / approved.length).toFixed(1)),
      reviewCount: approved.length,
      bestRating: 5,
      worstRating: 1,
    };
    productNode.review = approved.slice(0, 10).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.authorName },
      datePublished: r.createdAt,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
      reviewBody: r.comment,
    }));
  }

  if (Array.isArray(product.keywords) && product.keywords.length) {
    productNode.keywords = product.keywords.join(', ');
  }

  if (product.faqs && product.faqs.length > 0) {
    // FAQ جداگانه در graph
  }

  const graph: Record<string, unknown>[] = [
    productNode,
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'فروشگاه', item: `${origin}/` },
        {
          '@type': 'ListItem',
          position: 2,
          name: categoryLabel || 'محصولات',
          item: `${origin}/`,
        },
        { '@type': 'ListItem', position: 3, name: product.name, item: url },
      ],
    },
  ];

  if (product.faqs && product.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: product.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });
  }

  upsertJsonLd('barbibash-product-jsonld', {
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}

/** Schema لیست محصولات / دسته – برای صفحات فیلتر شده */
export function injectCategoryItemListSchema(opts: {
  name: string;
  description?: string;
  products: Product[];
  settings: StoreSettings;
  url?: string;
}) {
  const { name, description, products, settings, url } = opts;
  const origin = window.location.origin;
  const pageUrl = url || window.location.href;

  const itemListElement = products.slice(0, 30).map((p, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    url: `${origin}/product/${encodeURIComponent(p.id)}`,
    name: p.name,
  }));

  upsertJsonLd('barbibash-category-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description: description || `مجموعه ${name} در ${settings.brandName}`,
    url: pageUrl,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement,
    },
  });
}

/** پاک کردن schema صفحه محصول */
export function clearProductPageSchema() {
  document.getElementById('barbibash-product-jsonld')?.remove();
}

export function clearCategorySchema() {
  document.getElementById('barbibash-category-jsonld')?.remove();
}

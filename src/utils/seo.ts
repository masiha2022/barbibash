import type { Article, Product, Review, StoreSettings } from '../types';

export function injectStoreSchema(
  settings: StoreSettings,
  products: Product[],
  articles: Article[],
  reviews: Review[] = []
) {
  const id = 'barbibash-jsonld';
  const existing = document.getElementById(id);
  if (existing) existing.remove();

  const origin = window.location.origin;

  const reviewsByProduct: Record<string, { sum: number; count: number }> = {};
  reviews.forEach((r) => {
    if (!reviewsByProduct[r.productId]) {
      reviewsByProduct[r.productId] = { sum: 0, count: 0 };
    }
    reviewsByProduct[r.productId].sum += r.rating;
    reviewsByProduct[r.productId].count += 1;
  });

  const faqEntries = products
    .flatMap((p) => p.faqs || [])
    .filter((f) => f.question && f.answer)
    .slice(0, 12);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: settings.brandName,
        url: origin,
        logo: `${origin}/images/logo/logo.png`,
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: settings.supportPhone,
          contactType: 'customer service',
          availableLanguage: 'Persian',
        },
      },
      {
        '@type': 'WebSite',
        name: settings.brandName,
        url: origin,
        inLanguage: 'fa-IR',
      },
      ...products.slice(0, 18).map((p) => {
        const stats = reviewsByProduct[p.id];
        return {
          '@type': 'Product',
          name: p.name,
          sku: p.sku,
          url: `${origin}/?product=${encodeURIComponent(p.id)}`,
          category: p.category,
          brand: {
            '@type': 'Brand',
            name: p.origin ? `${settings.brandName} · ${p.origin}` : settings.brandName,
          },
          description: p.seoMeta || p.shortDescription,
          ...(Array.isArray(p.keywords) && p.keywords.length > 0
            ? { keywords: p.keywords.join(', ') }
            : {}),
          image: p.imageUrl ? `${origin}${p.imageUrl}` : undefined,
          ...(stats && stats.count > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: Number((stats.sum / stats.count).toFixed(1)),
                  reviewCount: stats.count,
                },
              }
            : {}),
          offers: {
            '@type': 'Offer',
            url: `${origin}/?product=${encodeURIComponent(p.id)}`,
            priceCurrency: 'IRR',
            price: p.price * 10,
            availability:
              p.inStock && p.stock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            seller: {
              '@type': 'Organization',
              name: settings.brandName,
            },
          },
        };
      }),
      ...articles.slice(0, 8).map((a) => ({
        '@type': 'Article',
        headline: a.title,
        description: a.seoMeta || a.excerpt,
        datePublished: a.publishedAt,
        inLanguage: 'fa-IR',
        image: a.imageUrl ? `${origin}${a.imageUrl}` : undefined,
      })),
      ...(faqEntries.length > 0
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: faqEntries.map((f) => ({
                '@type': 'Question',
                name: f.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: f.answer,
                },
              })),
            },
          ]
        : []),
    ],
  };

  const script = document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}

export function injectVerificationMeta(settings: StoreSettings) {
  if (settings.gscVerification) {
    let meta = document.querySelector('meta[name="google-site-verification"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'google-site-verification');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', settings.gscVerification);
  }
}

export function updatePageMeta(title: string, description?: string, keywords?: string[]) {
  document.title = title;
  const setMeta = (selector: string, attr: string, attrVal: string, content: string) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, attrVal);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };
  setMeta('meta[property="og:title"]', 'property', 'og:title', title);
  if (description) {
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  }
  if (keywords && keywords.length > 0) {
    setMeta('meta[name="keywords"]', 'name', 'keywords', keywords.join(', '));
  }
}

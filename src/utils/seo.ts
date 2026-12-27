import type { Article, Product, Review, StoreSettings } from '../types';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

function absoluteUrl(pathOrUrl?: string | null): string | undefined {
  if (!pathOrUrl) return undefined;
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('data:')) {
    return pathOrUrl;
  }
  const origin = window.location.origin;
  return pathOrUrl.startsWith('/') ? `${origin}${pathOrUrl}` : `${origin}/${pathOrUrl}`;
}

export function updatePageMeta(title: string, description: string, options?: {
  image?: string;
  url?: string;
  type?: 'website' | 'article' | 'product';
}) {
  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:type', options?.type || 'website');
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);

  const img = absoluteUrl(options?.image);
  if (img) {
    upsertMeta('property', 'og:image', img);
    upsertMeta('name', 'twitter:image', img);
  }

  const url = options?.url || window.location.href;
  upsertMeta('property', 'og:url', url);
  upsertLink('canonical', url);
}

export function injectVerificationMeta(settings: StoreSettings) {
  if (settings.gscVerification) {
    upsertMeta('name', 'google-site-verification', settings.gscVerification);
  }
  if (settings.gaMeasurementId && !document.getElementById('barbibash-ga')) {
    const s = document.createElement('script');
    s.id = 'barbibash-ga';
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${settings.gaMeasurementId}`;
    document.head.appendChild(s);
    const inline = document.createElement('script');
    inline.id = 'barbibash-ga-inline';
    inline.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${settings.gaMeasurementId}');`;
    document.head.appendChild(inline);
  }
}

export function trackGaEvent(eventName: string, params?: Record<string, unknown>) {
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag === 'function') gtag('event', eventName, params || {});
  } catch {
    // ignore
  }
}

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
    if (!r.approved) return;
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
        sameAs: [
          settings.instagramHandle ? `https://instagram.com/${settings.instagramHandle.replace('@', '')}` : null,
          settings.telegramHandle ? `https://t.me/${settings.telegramHandle.replace('@', '')}` : null,
        ].filter(Boolean),
      },
      {
        '@type': 'WebSite',
        name: settings.brandName,
        url: origin,
        inLanguage: 'fa-IR',
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'خانه', item: origin },
          { '@type': 'ListItem', position: 2, name: 'محصولات', item: `${origin}/#products` },
          { '@type': 'ListItem', position: 3, name: 'مجله', item: `${origin}/#magazine` },
        ],
      },
      ...products.slice(0, 24).map((p) => {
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
          image: p.imageUrl ? absoluteUrl(p.imageUrl) : undefined,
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
      ...articles.slice(0, 12).map((a) => ({
        '@type': 'Article',
        headline: a.title,
        description: a.seoMeta || a.excerpt,
        datePublished: a.publishedAt,
        inLanguage: 'fa-IR',
        image: a.imageUrl ? absoluteUrl(a.imageUrl) : undefined,
        url: `${origin}/?article=${encodeURIComponent(a.id)}`,
        author: { '@type': 'Organization', name: settings.brandName },
        publisher: {
          '@type': 'Organization',
          name: settings.brandName,
          logo: { '@type': 'ImageObject', url: `${origin}/images/logo/logo.png` },
        },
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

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
          { '@type': 'ListItem', position: 2, name: 'محصولات', item: `${origin}/` },
          { '@type': 'ListItem', position: 3, name: 'مجله', item: `${origin}/journal` },
          { '@type': 'ListItem', position: 4, name: 'مشاور', item: `${origin}/advisor` },
        ],
      },
      ...products.slice(0, 24).map((p) => {
        const stats = reviewsByProduct[p.id];
        return {
          '@type': 'Product',
          name: p.name,
          sku: p.sku,
          url: `${origin}/product/${encodeURIComponent(p.id)}`,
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
            url: `${origin}/product/${encodeURIComponent(p.id)}`,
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
        url: `${origin}/article/${encodeURIComponent(a.id)}`,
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


/** Schema اختصاصی صفحه محصول + FAQ + Breadcrumb برای Rich Results */
export function injectProductPageSchema(opts: {
  product: Product;
  settings: StoreSettings;
  reviews?: Review[];
  categoryLabel?: string;
}) {
  const { product, settings, reviews = [], categoryLabel } = opts;
  const id = 'barbibash-product-jsonld';
  const existing = document.getElementById(id);
  if (existing) existing.remove();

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
  const graph: Record<string, unknown>[] = [];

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
      name: product.origin ? `${settings.brandName}` : settings.brandName,
    },
    material: product.ingredients?.length ? product.ingredients.join('، ') : undefined,
    countryOfOrigin: product.origin || undefined,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'IRR',
      price: product.price * 10,
      priceValidUntil: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      availability:
        product.inStock && product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: settings.brandName },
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
    productNode.review = approved.slice(0, 8).map((r) => ({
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

  graph.push(productNode);

  graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'فروشگاه', item: origin + '/' },
      {
        '@type': 'ListItem',
        position: 2,
        name: categoryLabel || 'محصولات',
        item: origin + '/',
      },
      { '@type': 'ListItem', position: 3, name: product.name, item: url },
    ],
  });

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

  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.id = id;
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });
  document.head.appendChild(script);
}

export function clearProductPageSchema() {
  document.getElementById('barbibash-product-jsonld')?.remove();
}

/** ساخت meta description فنی و پر از سیگنال برای صفحه محصول */
export function buildProductSeoDescription(product: Product): string {
  const parts: string[] = [];
  if (product.seoMeta?.trim()) return product.seoMeta.trim().slice(0, 320);
  if (product.shortDescription) parts.push(product.shortDescription.trim());
  if (product.origin) parts.push(`ساخت ${product.origin}`);
  if (product.packCount) parts.push(`بسته ${product.packCount}`);
  if (product.ingredients?.length) {
    parts.push(`ترکیبات: ${product.ingredients.slice(0, 4).join('، ')}`);
  }
  if (product.sku) parts.push(`کد ${product.sku}`);
  const text = parts.filter(Boolean).join(' | ');
  return text.slice(0, 320);
}

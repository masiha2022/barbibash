/**
 * Schema.org کامل برای Rich Results
 * پوشش پیشنهادات: 21, 24, 25, 28
 */
export function productSchema(product: {
  name: string;
  description: string;
  imageUrl?: string | string[];
  price: number;
  compareAtPrice?: number;
  sku?: string;
  inStock: boolean;
  brand?: string;
  ratingValue?: number;
  reviewCount?: number;
  category?: string;
  url?: string;
}) {
  const images = Array.isArray(product.imageUrl)
    ? product.imageUrl
    : product.imageUrl
      ? [product.imageUrl]
      : undefined;

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: images,
    sku: product.sku,
    brand: {
      '@type': 'Brand',
      name: product.brand || 'باربی باش',
    },
    offers: {
      '@type': 'Offer',
      url: product.url || (typeof window !== 'undefined' ? window.location.href : undefined),
      priceCurrency: 'IRR',
      price: product.price,
      priceValidUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0],
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: 'باربی باش',
      },
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  if (product.ratingValue && product.reviewCount) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.ratingValue,
      reviewCount: product.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (product.category) {
    schema.category = product.category;
  }

  return schema;
}

export function organizationSchema(opts?: {
  name?: string;
  url?: string;
  logo?: string;
  phone?: string;
  sameAs?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: opts?.name || 'باربی باش',
    url: opts?.url || 'https://barbibash.bashbarbi10.workers.dev',
    logo: opts?.logo,
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: opts?.phone,
      contactType: 'customer service',
      availableLanguage: 'Persian',
    },
    sameAs: opts?.sameAs || [],
  };
}

export function breadcrumbSchema(
  items: { name: string; url: string }[]
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function articleSchema(article: {
  title: string;
  description: string;
  imageUrl?: string;
  publishedAt: string;
  modifiedAt?: string;
  authorName?: string;
  url?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.description,
    image: article.imageUrl,
    datePublished: article.publishedAt,
    dateModified: article.modifiedAt || article.publishedAt,
    author: {
      '@type': 'Person',
      name: article.authorName || 'تیم باربی باش',
    },
    publisher: {
      '@type': 'Organization',
      name: 'باربی باش',
    },
    mainEntityOfPage: article.url,
  };
}

export function faqSchema(
  questions: { question: string; answer: string }[]
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map((q) => ({
      '@type': 'Question',
      name: q.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: q.answer,
      },
    })),
  };
}

export function websiteSchema(opts?: { url?: string; name?: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: opts?.name || 'باربی باش',
    url: opts?.url || 'https://barbibash.bashbarbi10.workers.dev',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate:
          (opts?.url || 'https://barbibash.bashbarbi10.workers.dev') +
          '/?q={search_term_string}',
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

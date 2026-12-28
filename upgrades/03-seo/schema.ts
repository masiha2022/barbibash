/**
 * تولید Schema.org کامل برای محصولات، مقالات، سازمان و Breadcrumb
 * کمک به Rich Results گوگل و سئو
 */

export function productSchema(product: {
  name: string;
  description: string;
  imageUrl?: string;
  price: number;
  compareAtPrice?: number;
  sku?: string;
  inStock: boolean;
  brand?: string;
  ratingValue?: number;
  reviewCount?: number;
  category?: string;
}) {
  const schema: any = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.imageUrl,
    sku: product.sku,
    brand: {
      '@type': 'Brand',
      name: product.brand || 'باربی باش',
    },
    offers: {
      '@type': 'Offer',
      url: typeof window !== 'undefined' ? window.location.href : undefined,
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

export function faqSchema(faqs: Array<{ question: string; answer: string }>) {
  if (!faqs?.length) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  };
}

export function organizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'باربی باش',
    url: typeof window !== 'undefined' ? window.location.origin : 'https://barbibash.bashbarbi10.workers.dev',
    logo: typeof window !== 'undefined' ? `${window.location.origin}/images/logo/logo.png` : undefined,
    description: 'فروشگاه تخصصی مکمل‌های لاغری و تناسب اندام با ضمانت اصالت و مشاوره هوشمند',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      availableLanguage: 'Persian',
    },
    sameAs: [], // اینستاگرام و تلگرام را اینجا اضافه کنید
  };
}

export function breadcrumbSchema(items: Array<{ name: string; url: string }>) {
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

export function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'باربی باش',
    url: typeof window !== 'undefined' ? window.location.origin : 'https://barbibash.bashbarbi10.workers.dev',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: typeof window !== 'undefined' ? `${window.location.origin}/?q={search_term_string}` : undefined,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function injectJsonLd(data: object | null) {
  if (!data || typeof document === 'undefined') return;

  // جلوگیری از اسکریپت‌های تکراری
  const existing = document.querySelector(`script[data-schema="${(data as any)['@type'] || 'custom'}"]`);
  if (existing) existing.remove();

  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.setAttribute('data-schema', (data as any)['@type'] || 'custom');
  script.text = JSON.stringify(data);
  document.head.appendChild(script);
}

export function injectMultipleSchemas(schemas: Array<object | null>) {
  schemas.filter(Boolean).forEach((s) => injectJsonLd(s));
}

/**
 * Helper تولید Sitemap دینامیک
 * پوشش پیشنهاد: 22
 * این تابع را در Worker صدا بزنید تا sitemap.xml واقعی بسازید.
 */

interface SitemapItem {
  loc: string;
  lastmod?: string;
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority?: number;
}

export function buildSitemapXml(
  baseUrl: string,
  items: SitemapItem[]
): string {
  const urls = items
    .map((item) => {
      const lastmod = item.lastmod
        ? `<lastmod>${item.lastmod}</lastmod>`
        : '';
      const changefreq = item.changefreq
        ? `<changefreq>${item.changefreq}</changefreq>`
        : '';
      const priority =
        item.priority !== undefined
          ? `<priority>${item.priority.toFixed(1)}</priority>`
          : '';
      return `  <url>
    <loc>${baseUrl}${item.loc}</loc>
    ${lastmod}
    ${changefreq}
    ${priority}
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}

/** مثال استفاده در Worker:
 *
 * if (path === '/sitemap.xml') {
 *   const products = await getProducts();
 *   const articles = await getArticles();
 *   const items: SitemapItem[] = [
 *     { loc: '/', changefreq: 'daily', priority: 1.0 },
 *     ...products.map(p => ({
 *       loc: `/?product=${p.id}`,
 *       lastmod: p.updatedAt,
 *       changefreq: 'weekly',
 *       priority: 0.8,
 *     })),
 *     ...articles.map(a => ({
 *       loc: `/?article=${a.id}`,
 *       lastmod: a.publishedAt,
 *       changefreq: 'monthly',
 *       priority: 0.6,
 *     })),
 *   ];
 *   return new Response(buildSitemapXml(BASE_URL, items), {
 *     headers: { 'Content-Type': 'application/xml' },
 *   });
 * }
 */

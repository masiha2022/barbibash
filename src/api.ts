import type {
  AdminHealthSummary,
  AdvisorResponse,
  AnalyticsData,
  Article,
  ArticleDraft,
  BootstrapPayload,
  Coupon,
  Order,
  OrderStatus,
  PriceLogEntry,
  Product,
  ProductCopyDraft,
  RestockAlert,
  Review,
  StoreSettings,
} from './types';
import publicSeed from './data/seed.json';

const TOKEN_STORAGE_KEY = 'barbibash_admin_token';
export const ADMIN_UNAUTHORIZED_EVENT = 'barbibash:admin-unauthorized';

function notifyAdminUnauthorized() {
  setStoredAdminToken(null);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ADMIN_UNAUTHORIZED_EVENT));
  }
}

export function getStoredAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string | null) {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request<T>(url: string, options: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (auth) {
    const token = getStoredAdminToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store', credentials: 'same-origin', ...options, headers });
  } catch (err) {
    if (err instanceof TypeError) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      try {
        res = await fetch(url, { cache: 'no-store', credentials: 'same-origin', ...options, headers });
      } catch {
        throw new Error('ارتباط با سرور برقرار نشد؛ لطفاً اتصال اینترنت یا فیلترشکن (VPN) را بررسی کنید و دوباره تلاش کنید.');
      }
    } else {
      throw err;
    }
  }
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  let data: unknown = {};
  let parsedOk = false;
  if (text && contentType.includes('application/json')) {
    try {
      data = JSON.parse(text);
      parsedOk = true;
    } catch {
      data = {};
    }
  } else if (text && !text.trimStart().startsWith('<')) {
    try {
      data = JSON.parse(text);
      parsedOk = true;
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    if (auth && res.status === 401) {
      notifyAdminUnauthorized();
    }
    const errMsg =
      typeof data === 'object' &&
      data &&
      'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : 'خطایی در ارتباط با سرور رخ داد.';
    throw new Error(errMsg);
  }

  if (!parsedOk) {
    throw new Error('پاسخ سرور در قالب JSON دریافت نشد.');
  }

  return data as T;
}

export async function downloadAuthedFile(url: string, filename: string) {
  const token = getStoredAdminToken();
  const res = await fetch(url, {
    cache: 'no-store',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (res.status === 401) {
    notifyAdminUnauthorized();
    throw new Error('نشست مدیریت منقضی شده است؛ لطفاً دوباره وارد شوید.');
  }
  if (!res.ok) throw new Error('دانلود فایل ناموفق بود.');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export const api = {
  bootstrap: async (): Promise<BootstrapPayload> => {
    try {
      const payload = await request<BootstrapPayload>('/api/bootstrap', {}, true);
      if (payload && Array.isArray(payload.products) && payload.settings) {
        return payload;
      }
      throw new Error('ساختار پاسخ سرور ناقص است.');
    } catch {
      // Safe fallback when deployed static-only without the Worker/Express API attached
      return {
        ...(publicSeed as unknown as BootstrapPayload),
        storageMode: 'static',
      };
    }
  },

  trackEvent: (type: 'view' | 'whatsapp' | 'telegram' | 'cart' | 'search', key: string) => {
    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, key }),
    }).catch(() => {});
  },

  validateCoupon: (code: string) =>
    request<{ code: string; percent: number }>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  submitRestockAlert: (productId: string, phone: string) =>
    request<{ ok: boolean }>('/api/restock-alerts', {
      method: 'POST',
      body: JSON.stringify({ productId, phone }),
    }),

  submitReview: (payload: { productId: string; authorName: string; rating: number; comment: string }) =>
    request<{ ok: boolean; message: string }>('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createOrder: (payload: {
    customerName: string;
    phone: string;
    city: string;
    address: string;
    postalCode?: string;
    shippingMethod?: 'post' | 'tipax' | 'courier';
    shippingNote?: string;
    referralSource?: string;
    couponCode?: string;
    paymentMethod: 'cod' | 'card' | 'consult';
    notes?: string;
    items: Array<{ productId: string; variantId?: string; quantity: number }>;
  }) => request<Order>('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),

  trackOrder: (code: string, phone?: string) => {
    const query = phone ? `?phone=${encodeURIComponent(phone)}` : '';
    return request<{
      trackingCode: string;
      customerName: string;
      city: string;
      status: OrderStatus;
      postalTrackingNumber?: string;
      items: Order['items'];
      subtotal: number;
      discountAmount?: number;
      shippingFee: number;
      total: number;
      paymentMethod: Order['paymentMethod'];
      createdAt: string;
    }>(`/api/orders/track/${encodeURIComponent(code)}${query}`);
  },

  askAdvisor: (payload: {
    goal: string;
    activity: string;
    caffeineSensitive: boolean;
    bmi?: number;
    notes?: string;
  }) => request<AdvisorResponse>('/api/ai/advisor', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin auth
  adminLogin: (password: string) =>
    request<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  adminLogout: () => request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }, true),

  adminMe: () => request<{ authenticated: boolean }>('/api/admin/me', {}, true),

  changeAdminPassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>(
      '/api/admin/password',
      { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) },
      true
    ),

  // Admin uploads
  uploadImage: (dataUrl: string) =>
    request<{ url: string }>(
      '/api/upload',
      { method: 'POST', body: JSON.stringify({ dataUrl }) },
      true
    ),

  // Admin products
  createProduct: (payload: Partial<Product>) =>
    request<Product>('/api/products', { method: 'POST', body: JSON.stringify(payload) }, true),

  duplicateProduct: (id: string) =>
    request<Product>(`/api/products/${encodeURIComponent(id)}/duplicate`, { method: 'POST' }, true),

  updateProduct: (id: string, payload: Partial<Product>) =>
    request<Product>(
      `/api/products/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    ),

  deleteProduct: (id: string) =>
    request<{ ok: boolean }>(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' }, true),

  bulkAdjustPrice: (category: string, percentDelta: number) =>
    request<{ ok: boolean; updatedCount: number }>(
      '/api/admin/bulk-price',
      { method: 'POST', body: JSON.stringify({ category, percentDelta }) },
      true
    ),

  applyGlobalDiscount: (percent: number) =>
    request<{ ok: boolean; globalDiscount: number; announcementText: string }>(
      '/api/admin/global-discount',
      { method: 'POST', body: JSON.stringify({ percent }) },
      true
    ),

  mergeDuplicates: () =>
    request<{ ok: boolean; mergedCount: number; remainingCount: number }>(
      '/api/admin/merge-duplicates',
      { method: 'POST' },
      true
    ),

  generateBulkProductCopy: (mode: 'missing' | 'all' = 'missing') =>
    request<{ ok: boolean; updatedCount: number }>(
      '/api/ai/bulk-product-copy',
      { method: 'POST', body: JSON.stringify({ mode }) },
      true
    ),

  generateBulkKeywords: (mode: 'missing' | 'all' = 'missing') =>
    request<{ ok: boolean; updatedCount: number }>(
      '/api/ai/generate-keywords',
      { method: 'POST', body: JSON.stringify({ mode }) },
      true
    ),

  // Admin orders
  listOrders: () => request<Order[]>('/api/orders', {}, true),

  updateOrder: (
    id: string,
    payload: {
      status?: OrderStatus;
      postalTrackingNumber?: string;
      internalNote?: string;
      customerMessage?: string;
      cancelReason?: string;
      city?: string;
      address?: string;
      customerName?: string;
      phone?: string;
      shippingMethod?: 'post' | 'tipax' | 'courier';
      shippingNote?: string;
    }
  ) =>
    request<Order>(
      `/api/orders/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    ),

  // Admin coupons
  listCoupons: () => request<Coupon[]>('/api/admin/coupons', {}, true),

  mergeProducts: (payload: {
    productIds: string[];
    primaryId?: string;
    mergedName?: string;
    mode: 'variants' | 'highest';
    variantLabels?: Record<string, string>;
  }) =>
    request<{ ok: boolean; mergedProduct: Product; removedIds: string[] }>(
      '/api/admin/merge-products',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),

  createCoupon: (payload: { code: string; percent: number; maxUses: number; expiresAt?: string }) =>
    request<Coupon>('/api/admin/coupons', { method: 'POST', body: JSON.stringify(payload) }, true),

  toggleCoupon: (id: string, active: boolean) =>
    request<Coupon>(
      `/api/admin/coupons/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ active }) },
      true
    ),

  deleteCoupon: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' }, true),

  // Admin reviews
  listReviews: () => request<Review[]>('/api/admin/reviews', {}, true),

  approveReview: (id: string, approved: boolean) =>
    request<Review>(
      `/api/admin/reviews/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ approved }) },
      true
    ),

  deleteReview: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' }, true),

  // Admin restock alerts
  listRestockAlerts: () => request<RestockAlert[]>('/api/admin/restock-alerts', {}, true),

  markAlertNotified: (id: string, notified: boolean) =>
    request<RestockAlert>(
      `/api/admin/restock-alerts/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ notified }) },
      true
    ),

  deleteRestockAlert: (id: string) =>
    request<{ ok: boolean }>(
      `/api/admin/restock-alerts/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true
    ),

  // Admin analytics & health
  getAnalytics: () =>
    request<{ analytics: AnalyticsData; priceLogs: PriceLogEntry[] }>(
      '/api/admin/analytics',
      {},
      true
    ),

  getHealth: () => request<AdminHealthSummary>('/api/admin/health', {}, true),

  restoreBackup: (json: unknown) =>
    request<{ ok: boolean }>(
      '/api/admin/backup/restore',
      { method: 'POST', body: JSON.stringify(json) },
      true
    ),

  // Admin articles
  createArticle: (payload: Partial<Article>) =>
    request<Article>('/api/articles', { method: 'POST', body: JSON.stringify(payload) }, true),

  updateArticle: (id: string, payload: Partial<Article>) =>
    request<Article>(
      `/api/articles/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    ),

  deleteArticle: (id: string) =>
    request<{ ok: boolean }>(`/api/articles/${encodeURIComponent(id)}`, { method: 'DELETE' }, true),

  // Admin settings
  updateSettings: (
    payload: Partial<StoreSettings> & {
      telegramBotToken?: string;
      telegramChatId?: string;
      syncAnnouncement?: boolean;
    }
  ) => request<StoreSettings>('/api/settings', { method: 'PATCH', body: JSON.stringify(payload) }, true),

  // Admin AI helpers
  generateProductCopy: (payload: {
    name: string;
    category: string;
    keywords: string;
    origin?: string;
    packCount?: string;
  }) =>
    request<ProductCopyDraft>(
      '/api/ai/product-copy',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),

  generateArticleDraft: (topic: string) =>
    request<ArticleDraft>(
      '/api/ai/article-draft',
      { method: 'POST', body: JSON.stringify({ topic }) },
      true
    ),

  suggestArticleTopics: (seed?: string) =>
    request<{ topics: Array<{ title: string; angle: string; category: string }> }>(
      '/api/ai/article-topics',
      { method: 'POST', body: JSON.stringify({ seed: seed || '' }) },
      true
    ),

  generateArticleImage: (payload: { title: string; excerpt?: string }) =>
    request<{ dataUrl?: string; url?: string; prompt: string; note?: string }>(
      '/api/ai/article-image',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  competitorDomainScan: (body: {
    domain?: string;
    url?: string;
    existingProducts?: Array<{
      id: string;
      name: string;
      category?: string;
      price?: number;
      ingredients?: string[];
      benefits?: string[];
      shortDescription?: string;
      description?: string;
    }>;
  }) =>
    request<{
      domain: string;
      url: string;
      fitScore: number;
      tier: string;
      why: string;
      siteTitle?: string;
      siteSummary?: string;
      products: Array<{
        name: string;
        price?: number;
        compareAtPrice?: number;
        origin?: string;
        packCount?: string;
        shortDescription?: string;
        description?: string;
        ingredients?: string[];
        benefits?: string[];
        usage?: string;
        claims?: string[];
        weightClaims?: string[];
        imageUrl?: string;
        url?: string;
        matchScore?: number;
        matchedProductId?: string | null;
        matchedProductName?: string | null;
        action?: 'enrich_existing' | 'add_new' | 'skip';
        enrichNotes?: string;
        ingredientsRicher?: boolean;
      }>;
      notes: string[];
      claimsPolicyNote: string;
      error?: string;
    }>('/api/ai/competitor-domain-scan', { method: 'POST', body: JSON.stringify(body) }, true),

  autoFillMissingImages: (body: {
    domains: string[];
    productIds?: string[];
    minScore?: number;
    hints?: Array<{ name?: string; imageUrl?: string; domain?: string; pageUrl?: string }>;
  }) =>
    request<{
      ok: boolean;
      missingCount: number;
      candidateCount?: number;
      domainsScanned?: number;
      updated: Array<{
        id: string;
        name: string;
        imageUrl: string;
        sourceDomain: string;
        matchedName: string;
        score: number;
      }>;
      skipped: Array<{ id: string; name: string; reason: string; bestScore?: number; bestName?: string }>;
      sampleCandidates?: Array<{ name: string; sourceDomain: string; pageUrl: string }>;
      message?: string;
      error?: string;
    }>('/api/admin/auto-fill-missing-images', { method: 'POST', body: JSON.stringify(body) }, true),

  extractProductImage: (url: string) =>
    request<{ imageUrl?: string | null; candidates?: string[]; error?: string }>(
      '/api/admin/extract-product-image',
      { method: 'POST', body: JSON.stringify({ url }) },
      true
    ),

  importRemoteImage: (url: string) =>
    request<{ url: string; source?: string; error?: string }>(
      '/api/admin/import-remote-image',
      { method: 'POST', body: JSON.stringify({ url }) },
      true
    ),

};

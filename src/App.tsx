import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Menu,
  Moon,
  Plus,
  Scale,
  Search,
  ShoppingBag,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { api, getStoredAdminToken, setStoredAdminToken } from './api';
import { AboutFaqModal } from './components/AboutFaqModal';
const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
import { ArticleModal } from './components/ArticleModal';
import { AuthenticitySection } from './components/AuthenticitySection';
import { CartDrawer } from './components/CartDrawer';
import { CompareModal } from './components/CompareModal';
import { HeroComposition } from './components/HeroComposition';
import { OrderTrackModal } from './components/OrderTrackModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { RitualBuilderSection } from './components/RitualBuilderSection';
import { StudioVessel } from './components/StudioVessel';
import { WellnessAdvisorSection } from './components/WellnessAdvisorSection';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { SkeletonGrid } from './components/SkeletonCard';
import { MedicalDisclaimer } from './components/MedicalDisclaimer';
import { ExitIntentPopup } from './components/ExitIntentPopup';
import { JournalPage } from './components/JournalPage';
import { AdvisorPage } from './components/AdvisorPage';
import { ClaimTrustStrip } from './components/ClaimTrustStrip';
import { AccountPage } from './components/AccountPage';
import { captureReferralFromUrl, getSession } from './utils/referral';
import { MobileStatsBar } from './components/MobileStatsBar';
import { computeTrustStats, trustStatLines } from './utils/trustStats';
import { storeUtmOnce } from './utils/tracking';
import type {
  Article,
  CartItem,
  CategoryId,
  CategoryInfo,
  Order,
  Product,
  Review,
  StoreSettings,
} from './types';
import {
  calcDiscountPercent,
  formatDateFa,
  formatToman,
  getProductTags,
  getTagBadgeClasses,
  toPersianDigits,
} from './utils/format';
import {
  injectStoreSchema,
  injectVerificationMeta,
  updatePageMeta,
  trackGaEvent,
  injectProductPageSchema,
  clearProductPageSchema,
  buildProductSeoDescription,
} from './utils/seo';
import {
  articlePath,
  homePath,
  journalPath,
  advisorPath,
  accountPath,
  navigateTo,
  parsePathname,
  productPath,
  redirectLegacyQueryToPath,
} from './utils/routes';

const CART_STORAGE_KEY = 'barbibash_cart_v1';
const THEME_STORAGE_KEY = 'barbibash_theme_v1';
const WISHLIST_STORAGE_KEY = 'barbibash_wishlist_v1';
const RECENT_STORAGE_KEY = 'barbibash_recent_v1';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  const [view, setView] = useState<'store' | 'admin'>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/admin') {
      return 'admin';
    }
    return 'store';
  });
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [customerSession, setCustomerSession] = useState(() =>
    typeof window !== 'undefined' ? getSession() : null
  );
  const [isAdminSession, setIsAdminSession] = useState(() =>
    typeof window !== 'undefined' ? Boolean(getStoredAdminToken()) : false
  );
  const [orderBadge, setOrderBadge] = useState(0);
  const [clubOfferOpen, setClubOfferOpen] = useState(false);

  useEffect(() => {
    if (view !== 'store') return;
    try {
      if (localStorage.getItem('barbibash_club_offer_dismissed_v1') === '1') return;
    } catch {
      /* ignore */
    }
    const tmr = window.setTimeout(() => setClubOfferOpen(true), 2200);
    return () => window.clearTimeout(tmr);
  }, [view]);

  // Dark mode state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Capture UTM and referral code on first load
  useEffect(() => {
    storeUtmOnce();
    captureReferralFromUrl();
  }, []);

  useEffect(() => {
    const readBadge = () => {
      try {
        setOrderBadge(Number(localStorage.getItem('barbibash_order_badge_v1') || '0') || 0);
      } catch {
        setOrderBadge(0);
      }
    };
    readBadge();
    window.addEventListener('barbibash-order-badge', readBadge);
    return () => window.removeEventListener('barbibash-order-badge', readBadge);
  }, []);

  useEffect(() => {
    if (!customerSession?.phone) return;
    let cancelled = false;
    const statusFa: Record<string, string> = {
      pending: 'در انتظار تأیید',
      confirmed: 'تأیید شد — فیش را از حساب من بارگذاری کنید',
      payment_review: 'فیش در حال بررسی است',
      ready_to_ship: 'سفارش آماده ارسال شد',
      shipped: 'سفارش ارسال شد',
      delivered: 'سفارش تحویل شد',
      cancelled: 'سفارش لغو شد',
    };
    const check = async () => {
      try {
        const digits = String(customerSession.phone).replace(/\D/g, '');
        const res = await fetch(`/api/orders/mine?phone=${encodeURIComponent(digits)}`);
        const data = await res.json();
        if (cancelled || !data.success || !Array.isArray(data.orders)) return;
        let seen: Record<string, string> = {};
        let notes: Array<{ id: string; text: string; at: string }> = [];
        try {
          seen = JSON.parse(localStorage.getItem('barbibash_order_seen_v1') || '{}');
          notes = JSON.parse(localStorage.getItem('barbibash_order_notes_v1') || '[]');
        } catch { /* ignore */ }
        let changed = false;
        for (const o of data.orders as Array<{ id: string; status: string; trackingCode?: string }>) {
          const prev = seen[o.id];
          if (prev && prev !== o.status) {
            const label = statusFa[o.status] || o.status;
            const text = `سفارش ${o.trackingCode || ''}： ${label}`;
            notes.unshift({ id: `${o.id}-${o.status}-${Date.now()}`, text: text.replace('：', ':'), at: new Date().toISOString() });
            changed = true;
          }
          seen[o.id] = o.status;
        }
        localStorage.setItem('barbibash_order_seen_v1', JSON.stringify(seen));
        if (changed) {
          notes = notes.slice(0, 20);
          localStorage.setItem('barbibash_order_notes_v1', JSON.stringify(notes));
          localStorage.setItem('barbibash_order_badge_v1', String(notes.length));
          window.dispatchEvent(new Event('barbibash-order-badge'));
          const last = notes[0]?.text;
          if (last) {
            try {
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                new Notification('باربی باش', { body: last + ' — حساب من را باز کنید' });
              }
            } catch { /* ignore */ }
            // toast via custom event consumed below
            window.dispatchEvent(new CustomEvent('barbibash-order-toast', { detail: last + ' — حساب من را ببینید' }));
          }
        } else {
          localStorage.setItem('barbibash_order_badge_v1', String(notes.length));
          window.dispatchEvent(new Event('barbibash-order-badge'));
        }
      } catch { /* ignore */ }
    };
    void check();
    const t = window.setInterval(() => void check(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
  }, [customerSession?.phone]);

  // Keep URL in sync with admin vs store (no admin button on storefront)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const target = view === 'admin' ? '/admin' : '/';
    if (window.location.pathname.replace(/\/+$/, '') !== target.replace(/\/+$/, '')) {
      window.history.replaceState(null, '', target + window.location.search + window.location.hash);
    }
  }, [view]);

  // Catalog filters
  const [selectedCategory, setSelectedCategory] = useState<'all' | CategoryId>('all');
  const [selectedTag, setSelectedTag] = useState<'all' | 'پرفروش' | 'محبوب' | 'تخفیف ویژه'>('all');
  const [selectedOrigin, setSelectedOrigin] = useState<string>('all');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [priceMax, setPriceMax] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'discount-desc' | 'newest'>('featured');
  const [visibleCount, setVisibleCount] = useState(6);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Wishlist (persisted locally)
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore storage errors
    }
  }, [wishlistIds]);

  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentIds.slice(0, 12)));
    } catch {
      // ignore
    }
  }, [recentIds]);

  const pushRecent = useCallback((productId: string) => {
    setRecentIds((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 12));
  }, []);

  // Compare selection (up to 3 products)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Modals & drawers
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);
  /** مسیر فعلی — برای رندر اجباری صفحات /advisor و /journal */
  const [locationPath, setLocationPath] = useState(
    () => (typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  const syncLocationPath = useCallback(() => {
    setLocationPath(window.location.pathname);
  }, []);

  const [trackOpen, setTrackOpen] = useState(false);

  const openProductPage = useCallback((product: Product) => {
    setMobileMenuOpen(false);
    setTrackOpen(false);
    setActiveArticle(null);
    setActiveProduct(product);
    pushRecent(product.id);
    navigateTo(productPath(product.id));
    setLocationPath(productPath(product.id));
  }, [pushRecent]);

  const openArticlePage = useCallback((article: Article) => {
    setMobileMenuOpen(false);
    setTrackOpen(false);
    setActiveProduct(null);
    setActiveArticle(article);
    navigateTo(articlePath(article.id));
    setLocationPath(articlePath(article.id));
  }, []);

  const openJournalPage = useCallback(() => {
    setMobileMenuOpen(false);
    setTrackOpen(false);
    setActiveProduct(null);
    setActiveArticle(null);
    navigateTo(journalPath());
    setLocationPath(journalPath());
  }, []);

  const openAccountPage = useCallback(() => {
    setMobileMenuOpen(false);
    setTrackOpen(false);
    setActiveProduct(null);
    setActiveArticle(null);
    try {
      localStorage.setItem('barbibash_order_notes_v1', '[]');
      localStorage.setItem('barbibash_order_badge_v1', '0');
      window.dispatchEvent(new Event('barbibash-order-badge'));
    } catch { /* ignore */ }
    navigateTo(accountPath());
    setLocationPath(accountPath());
  }, []);

  const openAdvisorPage = useCallback(() => {
    setMobileMenuOpen(false);
    setTrackOpen(false);
    setActiveProduct(null);
    setActiveArticle(null);
    navigateTo(advisorPath());
    setLocationPath(advisorPath());
  }, []);

  const goHome = useCallback(() => {
    setMobileMenuOpen(false);
    setActiveProduct(null);
    setActiveArticle(null);
    if (window.location.pathname.replace(/\/+$/, '') === '/admin') {
      window.history.replaceState(null, '', '/');
    }
    navigateTo(homePath());
    setLocationPath(homePath());
  }, []);

  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [infoModalTab, setInfoModalTab] = useState<'faq' | 'about' | 'policy' | 'privacy'>('faq');
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const deepLinkHandledRef = useRef(false);

  // Local cart state
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed)
        ? parsed.filter(
            (i): i is CartItem =>
              Boolean(i) &&
              typeof i === 'object' &&
              typeof i.productId === 'string' &&
              typeof i.quantity === 'number'
          )
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  // Close instant search dropdown on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) showToast(detail);
    };
    window.addEventListener('barbibash-order-toast', onToast as EventListener);
    return () => window.removeEventListener('barbibash-order-toast', onToast as EventListener);
  }, [showToast]);


  const loadStore = useCallback(async () => {
    try {
      setLoadError(null);
      const data = await api.bootstrap();
      setProducts(data.products);
      setCategories(data.categories);
      setArticles(data.articles);
      setReviews(data.reviews || []);
      setSettings(data.settings);
      injectStoreSchema(data.settings, data.products, data.articles, data.reviews || []);
      injectVerificationMeta(data.settings);

      // Handle deep-links from sitemap or shared URLs once
      if (!deepLinkHandledRef.current) {
        deepLinkHandledRef.current = true;
        const params = new URLSearchParams(window.location.search);
        const qParam = params.get('q');
        if (qParam) setSearchQuery(qParam);

        // ریدایرکت لینک قدیمی ?product= / ?article= به مسیر تمیز
        redirectLegacyQueryToPath();

        const route = parsePathname(window.location.pathname);
        if (route.name === 'admin') {
          setView('admin');
          setIsAdminSession(Boolean(getStoredAdminToken()));
        } else if (route.name === 'product') {
          const found = data.products.find((p) => p.id === route.id);
          if (found) {
            setActiveProduct(found);
            pushRecent(found.id);
          }
        } else if (route.name === 'article') {
          const found = data.articles.find((a) => a.id === route.id);
          if (found) setActiveArticle(found);
        }
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'دریافت اطلاعات فروشگاه ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  // Dynamic SEO page title & meta description when viewing a product or article
  useEffect(() => {
    if (!settings) return;
    const origin = window.location.origin;
    if (activeProduct) {
      const catLabel =
        categories.find((c) => c.id === activeProduct.category)?.label || activeProduct.category;
      const desc = buildProductSeoDescription(activeProduct);
      const titleBits = [
        activeProduct.name,
        activeProduct.origin ? activeProduct.origin : null,
        activeProduct.packCount ? activeProduct.packCount : null,
        settings.brandName,
      ].filter(Boolean);
      updatePageMeta(titleBits.join(' | '), desc, {
        image: activeProduct.imageUrl || activeProduct.gallery?.[0],
        url: `${origin}${productPath(activeProduct.id)}`,
        type: 'product',
      });
      injectProductPageSchema({
        product: activeProduct,
        settings,
        reviews,
        categoryLabel: catLabel,
      });
      trackGaEvent('view_item', {
        item_id: activeProduct.id,
        item_name: activeProduct.name,
        value: activeProduct.price,
      });
    } else if (activeArticle) {
      clearProductPageSchema();
      updatePageMeta(
        `${activeArticle.title} | ${settings.brandName}`,
        activeArticle.seoMeta || activeArticle.excerpt,
        {
          image: activeArticle.imageUrl,
          url: `${origin}${articlePath(activeArticle.id)}`,
          type: 'article',
        }
      );
    } else {
      clearProductPageSchema();
      updatePageMeta(
        `${settings.brandName} | فروشگاه تخصصی مکمل‌های لاغری و تناسب اندام`,
        settings.heroSubtitle,
        {
          image: '/images/logo/logo.png',
          url: origin,
          type: 'website',
        }
      );
    }
  }, [activeProduct, activeArticle, settings, categories, reviews]);

  // Back/forward مرورگر برای صفحات مستقل
  useEffect(() => {
    const onPop = () => {
      redirectLegacyQueryToPath();
      const path = window.location.pathname;
      setLocationPath(path);
      const route = parsePathname(path);
      if (route.name === 'admin') {
        setView('admin');
          setIsAdminSession(Boolean(getStoredAdminToken()));
        setActiveProduct(null);
        setActiveArticle(null);
        return;
      }
      setView('store');
      if (route.name === 'product') {
        setActiveProduct((prev) => {
          if (prev?.id === route.id) return prev;
          return products.find((p) => p.id === route.id) || null;
        });
        setActiveArticle(null);
        return;
      }
      if (route.name === 'article') {
        setActiveArticle((prev) => {
          if (prev?.id === route.id) return prev;
          return articles.find((a) => a.id === route.id) || null;
        });
        setActiveProduct(null);
        return;
      }
      // home | journal | advisor
      setActiveProduct(null);
      setActiveArticle(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [products, articles]);

  // متای صفحات مجله و مشاور
  useEffect(() => {
    if (!settings) return;
    const route = parsePathname(window.location.pathname);
    if (activeProduct || activeArticle) return;
    if (route.name === 'journal') {
      updatePageMeta(
        `مجله سلامت | ${settings.brandName}`,
        'مقالات علمی و کاربردی تناسب اندام، لاغری و انتخاب مکمل در مجله باربی باش.',
        { url: `${window.location.origin}${journalPath()}`, type: 'website' }
      );
    } else if (route.name === 'advisor') {
      updatePageMeta(
        `مشاور هوشمند تناسب اندام | ${settings.brandName}`,
        'محاسبه BMI، کالری، پروتئین و پیشنهاد مکمل مناسب بر اساس هدف شما.',
        { url: `${window.location.origin}${advisorPath()}`, type: 'website' }
      );
    }
  }, [settings, activeProduct, activeArticle]);

  useEffect(() => {
    if (activeProduct) pushRecent(activeProduct.id);
  }, [activeProduct, pushRecent]);



  // Debounced search query analytics
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(() => {
      api.trackEvent('search', q);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Storefront displays only published products (drafts remain visible inside AdminPanel)
  const publishedProducts = useMemo(
    () => products.filter((p) => p.published !== false),
    [products]
  );

  const availableOrigins = useMemo(() => {
    const set = new Set<string>();
    publishedProducts.forEach((p) => {
      if (p.origin && p.origin.trim()) set.add(p.origin.trim());
    });
    return Array.from(set);
  }, [publishedProducts]);

  const instantMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return publishedProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.origin || '').toLowerCase().includes(q) ||
          (p.keywords || []).some((k) => k.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [publishedProducts, searchQuery]);

  const matchesTagFilter = (product: Product, tagFilter: typeof selectedTag) => {
    if (tagFilter === 'all') return true;
    const tags = getProductTags(product);
    if (tagFilter === 'تخفیف ویژه') {
      return tags.includes('تخفیف ویژه') || tags.includes('تخفیف');
    }
    return tags.includes(tagFilter);
  };

  const tagCounts = useMemo(
    () => ({
      'پرفروش': publishedProducts.filter((p) => getProductTags(p).includes('پرفروش')).length,
      'محبوب': publishedProducts.filter((p) => getProductTags(p).includes('محبوب')).length,
      'تخفیف ویژه': publishedProducts.filter((p) => {
        const tags = getProductTags(p);
        return tags.includes('تخفیف ویژه') || tags.includes('تخفیف');
      }).length,
    }),
    [publishedProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = publishedProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!matchesTagFilter(p, selectedTag)) return false;
      if (selectedOrigin !== 'all' && (p.origin || '').trim() !== selectedOrigin) return false;
      if (onlyInStock && (!p.inStock || p.stock <= 0)) return false;
      if (priceMax !== null && p.price > priceMax) return false;
      if (onlyWishlist && !wishlistIds.includes(p.id)) return false;
      if (q) {
        const tags = getProductTags(p);
        const match =
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.origin || '').toLowerCase().includes(q) ||
          tags.some((t) => t.toLowerCase().includes(q)) ||
          (p.keywords || []).some((k) => k.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'discount-desc') {
      return [...list].sort(
        (a, b) =>
          (calcDiscountPercent(b.price, b.compareAtPrice) ?? 0) -
          (calcDiscountPercent(a.price, a.compareAtPrice) ?? 0)
      );
    }
    if (sortBy === 'newest') {
      return [...list].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    }
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [publishedProducts, selectedCategory, selectedTag, selectedOrigin, onlyInStock, onlyWishlist, wishlistIds, searchQuery, sortBy, priceMax]);

  useEffect(() => {
    setVisibleCount(6);
  }, [selectedCategory, selectedTag, selectedOrigin, onlyInStock, onlyWishlist, searchQuery, sortBy, priceMax]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const flagshipProducts = useMemo(() => [] as Product[], []);

  /** End of local calendar day — stable discount timer */
  const discountEndsAt = useMemo(() => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }, []);

  /** Real trust counters only (reviews + in-stock); no invented order/viewer numbers */
  const trustStats = useMemo(
    () => computeTrustStats({ reviews, products: publishedProducts }),
    [reviews, publishedProducts]
  );
  const trustStatsLine = useMemo(
    () => trustStatLines(trustStats).join(' · '),
    [trustStats]
  );

  const ratingMap = useMemo(() => {
    const map: Record<string, { avg: number; count: number }> = {};
    reviews.forEach((r) => {
      if (!map[r.productId]) map[r.productId] = { avg: 0, count: 0 };
      map[r.productId].avg += r.rating;
      map[r.productId].count += 1;
    });
    Object.keys(map).forEach((id) => {
      map[id].avg = map[id].avg / map[id].count;
    });
    return map;
  }, [reviews]);

  const compareProducts = useMemo(
    () => publishedProducts.filter((p) => compareIds.includes(p.id)),
    [publishedProducts, compareIds]
  );

  const toggleWishlist = useCallback(
    (id: string) => {
      const product = products.find((p) => p.id === id);
      setWishlistIds((prev) => {
        if (prev.includes(id)) {
          if (product) showToast(`«${product.name}» از علاقه‌مندی‌ها حذف شد.`);
          return prev.filter((item) => item !== id);
        }
        if (product) showToast(`«${product.name}» به علاقه‌مندی‌ها اضافه شد.`);
        return [...prev, id];
      });
    },
    [products, showToast]
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return sum;
      const variant = product.variants?.find((v) => v.id === item.variantId);
      const price = variant?.price ?? product.price;
      return sum + price * item.quantity;
    }, 0);
  }, [cart, products]);

  const cartLines = useMemo(() => {
    return cart.map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return {
        name: product?.name || 'محصول',
        quantity: item.quantity,
        variantLabel: item.variantLabel,
        price: product?.price,
      };
    });
  }, [cart, products]);

  const toggleCompareProduct = useCallback(
    (id: string) => {
      setCompareIds((prev) => {
        if (prev.includes(id)) return prev.filter((item) => item !== id);
        if (prev.length >= 3) {
          showToast('حداکثر ۳ محصول را می‌توانید همزمان مقایسه کنید.');
          return prev;
        }
        return [...prev, id];
      });
    },
    [showToast]
  );

  const handleAddToCart = (productId: string, variantId: string | undefined, quantity: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product || !product.inStock || product.stock <= 0) {
      showToast('این محصول در حال حاضر ناموجود است.');
      return;
    }
    const variant = product.variants?.find((v) => v.id === variantId);

    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === productId && i.variantId === variantId);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(product.stock, next[idx].quantity + quantity),
        };
        return next;
      }
      return [...prev, { productId, variantId, variantLabel: variant?.label, quantity }];
    });
    api.trackEvent('cart', productId);
    showToast(`«${product.name}» به سبد خرید اضافه شد.`);
  };

  const handleAddMultiple = (itemsToAdd: Product[]) => {
    const valid = itemsToAdd.filter((p) => p.inStock && p.stock > 0);
    if (valid.length === 0) return;
    setCart((prev) => {
      let next = [...prev];
      for (const product of valid) {
        const variantId = product.variants?.[0]?.id;
        const variantLabel = product.variants?.[0]?.label;
        const idx = next.findIndex((i) => i.productId === product.id && i.variantId === variantId);
        if (idx > -1) {
          next[idx] = {
            ...next[idx],
            quantity: Math.min(product.stock, next[idx].quantity + 1),
          };
        } else {
          next.push({ productId: product.id, variantId, variantLabel, quantity: 1 });
        }
      }
      return next;
    });
    valid.forEach((p) => api.trackEvent('cart', p.id));
    showToast(`${toPersianDigits(valid.length)} محصول برنامه پیشنهادی به سبد خرید اضافه شد.`);
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, variantId: string | undefined, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantId === variantId)));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.variantId === variantId ? { ...i, quantity: nextQty } : i
      )
    );
  };

  const handleRemoveItem = (productId: string, variantId: string | undefined) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.variantId === variantId)));
  };

  const handleOrderCreated = (_order: Order) => {
    void loadStore();
  };

  const openInfoModal = (tab: 'faq' | 'about' | 'policy' | 'privacy') => {
    setInfoModalTab(tab);
    setInfoModalOpen(true);
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const route = parsePathname(locationPath);
    const onExtraPage =
      route.name === 'product' ||
      route.name === 'article' ||
      route.name === 'journal' ||
      route.name === 'advisor';
    if (onExtraPage) {
      setActiveProduct(null);
      setActiveArticle(null);
      navigateTo(homePath());
      setLocationPath(homePath());
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }
    if (view !== 'store') {
      setView('store');
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedTag('all');
    setSelectedOrigin('all');
    setOnlyInStock(false);
    setPriceMax(null);
    setOnlyWishlist(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-surface-muted)] dark:bg-[var(--color-canvas)] flex flex-col">
        <div className="flex-1 max-w-7xl mx-auto w-full px-5 sm:px-8 lg:px-10 py-10">
          <div className="mb-8 space-y-3">
            <div className="h-8 w-48 bg-zinc-200 dark:bg-zinc-800 rounded-lg animate-pulse" />
            <div className="h-4 w-72 bg-zinc-100 dark:bg-zinc-800 rounded animate-pulse" />
          </div>
          <SkeletonGrid count={8} />
          <p className="mt-8 text-center text-sm text-[var(--color-ink-muted)]">
            در حال بارگذاری فروشگاه باربی باش...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !settings) {
    return (
      <div className="min-h-screen bg-[var(--color-surface-muted)] dark:bg-[var(--color-canvas)] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[var(--color-surface)] p-8 rounded-xl border border-[var(--color-line)] text-center space-y-4">
          <h1 className="text-lg font-bold text-[var(--color-ink)] dark:text-[var(--color-ink)]">
            امکان دریافت اطلاعات وجود ندارد
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)]">
            {loadError || 'اتصال با سرور برقرار نشد.'}
          </p>
          <button
            type="button"
            onClick={() => void loadStore()}
            className="px-5 py-2.5 rounded-lg bg-[var(--color-berry)] text-white text-sm font-semibold cursor-pointer"
          >
            تلاش مجدد
          </button>
        </div>
      </div>
    );
  }

  const pathRoute = parsePathname(locationPath);
  const isIndependentPage =
    view === 'store' &&
    (pathRoute.name === 'product' ||
      pathRoute.name === 'article' ||
      pathRoute.name === 'journal' ||
      pathRoute.name === 'advisor' ||
      pathRoute.name === 'account');

  if (isIndependentPage) {
    return (
      <div className="min-h-screen bg-[var(--color-surface-muted)] dark:bg-[var(--color-canvas)] text-[var(--color-ink)] dark:text-[var(--color-ink)] flex flex-col transition-colors">
        {pathRoute.name === 'product' && activeProduct ? (
          <ProductDetailModal
            product={activeProduct}
            allProducts={publishedProducts}
            categories={categories}
            reviews={reviews}
            settings={settings}
            presentation="page"
            onClose={goHome}
            onSelectProduct={(p) => openProductPage(p)}
            onAddToCart={handleAddToCart}
            onNotify={showToast}
          />
        ) : null}
        {pathRoute.name === 'product' && !activeProduct ? (
          <div className="max-w-lg mx-auto px-5 py-20 text-center space-y-4">
            <p className="text-sm text-[var(--color-ink-muted)]">محصول پیدا نشد یا حذف شده است.</p>
            <button type="button" onClick={goHome} className="text-sm font-semibold text-[var(--color-berry)]">
              بازگشت به فروشگاه
            </button>
          </div>
        ) : null}
        {pathRoute.name === 'article' && activeArticle ? (
          <ArticleModal
            article={activeArticle}
            products={publishedProducts}
            articles={articles}
            presentation="page"
            onOpenArticle={openArticlePage}
            onClose={() => {
              navigateTo(journalPath());
              setActiveArticle(null);
            }}
            onOpenProduct={(p) => openProductPage(p)}
          />
        ) : null}
        {pathRoute.name === 'article' && !activeArticle ? (
          <div className="max-w-lg mx-auto px-5 py-20 text-center space-y-4">
            <p className="text-sm text-[var(--color-ink-muted)]">مقاله پیدا نشد.</p>
            <button type="button" onClick={openJournalPage} className="text-sm font-semibold text-[var(--color-berry)]">
              بازگشت به مجله
            </button>
          </div>
        ) : null}
        {pathRoute.name === 'journal' ? (
          <JournalPage articles={articles} onOpenArticle={openArticlePage} onBack={goHome} />
        ) : null}
        {pathRoute.name === 'account' ? (
          <AccountPage onBack={goHome} onSessionChange={setCustomerSession} />
        ) : null}
        {pathRoute.name === 'advisor' ? (
          <AdvisorPage
            products={publishedProducts}
            settings={settings}
            onOpenProduct={openProductPage}
            onAddToCart={handleAddToCart}
            onBack={goHome}
          />
        ) : null}

        <CartDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cart}
          products={products}
          settings={settings}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearCart={() => setCart([])}
          onOrderCreated={handleOrderCreated}
        />
        {settings?.whatsappNumber ? (
          <FloatingWhatsApp
            phone={settings.whatsappNumber.replace(/\D/g, '')}
            cartCount={cartCount}
            cartTotal={cartTotal}
            cartLines={cartLines}
            brandName={settings.brandName || 'باربی باش'}
            currentPage={activeProduct ? 'product' : activeArticle ? 'article' : 'home'}
            productName={activeProduct?.name}
          />
        ) : null}
        <OrderTrackModal open={trackOpen} onClose={() => setTrackOpen(false)} />

        {toast && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-5 py-2.5 rounded-lg bg-[var(--color-ink)] dark:bg-[var(--color-ink)] text-white dark:text-[var(--color-canvas)] text-xs font-medium shadow-lg animate-panel-rise whitespace-nowrap no-print">
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col transition-colors">
      <a href="#products" className="bb-skip-link no-print">
        پرش به محصولات
      </a>
      {/* Slim dismissible announcement strip */}
      {settings.announcementEnabled && settings.announcementText && !announcementDismissed && view === 'store' && (
        <div className="bg-[var(--color-surface-muted)] text-[var(--color-surface-muted)] h-9 px-4 flex items-center justify-between text-[12px] no-print">
          <span className="w-6 shrink-0" />
          <p className="truncate font-medium text-center">{settings.announcementText}</p>
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            aria-label="بستن اعلان"
            className="w-6 h-6 flex items-center justify-center text-white/75 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Strict 3-zone Top Bar Contract */}
      <header role="banner" className="sticky top-0 z-40 bg-[var(--color-canvas)]/95 backdrop-blur-sm border-b border-[var(--color-line)] no-print">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setView('store');
              if (window.location.pathname !== '/') {
                window.history.replaceState(null, '', '/');
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-xl font-bold tracking-tight text-[var(--color-ink)] dark:text-[var(--color-ink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings.brandName}
          </button>

          {/* حساب من برای مشتری | خروج فقط داخل پنل ادمین */}
          {view === 'admin' ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setView('store');
                  setIsAdminSession(false);
                  window.history.replaceState(null, '', '/');
                }}
                className="px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border border-[var(--color-line)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
              >
                فروشگاه
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    void api.adminLogout?.();
                  } catch { /* ignore */ }
                  setStoredAdminToken(null);
                  setIsAdminSession(false);
                  setView('store');
                  window.history.replaceState(null, '', '/');
                }}
                className="px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border border-red-300 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                خروج
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAccountPage()}
              className="px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border border-[var(--color-berry)] text-[var(--color-berry)] hover:bg-[var(--color-berry)] hover:text-white transition-colors cursor-pointer shrink-0"
            >
              {customerSession ? 'حساب من' : 'ورود'}
            </button>
          )}

          {/* Zone 2: nav links (بدون پنل مدیریت) */}
          <nav aria-label="منوی اصلی" className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--color-ink-muted)]">
            <button
              type="button"
              onClick={() => scrollToSection('products')}
              className="hover:text-[var(--color-ink)] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              فروشگاه
            </button>
            <button
              type="button"
              onClick={openAdvisorPage}
              className="hover:text-[var(--color-ink)] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              مشاور هوشمند
            </button>
            <button
              type="button"
              onClick={openAccountPage}
              className="hover:text-[var(--color-ink)] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer font-semibold text-[var(--color-berry)]"
            >
              حساب من
            </button>
            <button
              type="button"
              onClick={openJournalPage}
              className="hover:text-[var(--color-ink)] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              مجله سلامت
            </button>
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="hover:text-[var(--color-ink)] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              پیگیری سفارش
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2 rounded-lg bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">سبد خرید ({toPersianDigits(cartCount)})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="منو"
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-[var(--color-line)] text-[var(--color-ink)] dark:text-[var(--color-ink)] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] px-5 py-3 flex flex-col gap-1 text-sm font-medium text-[var(--color-ink-muted)] dark:text-[var(--color-ink-muted)]">
            <button
              type="button"
              onClick={() => scrollToSection('products')}
              className="text-right py-2.5 border-b border-[var(--color-surface-muted)] dark:border-[var(--color-line)] cursor-pointer"
            >
              فروشگاه
            </button>
            <button
              type="button"
              onClick={openAdvisorPage}
              className="text-right py-2.5 border-b border-[var(--color-surface-muted)] dark:border-[var(--color-line)] cursor-pointer"
            >
              مشاور هوشمند
            </button>
            <button
              type="button"
              onClick={openJournalPage}
              className="text-right py-2.5 border-b border-[var(--color-surface-muted)] dark:border-[var(--color-line)] cursor-pointer"
            >
              مجله سلامت
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setTrackOpen(true);
              }}
              className="text-right py-2.5 border-b border-[var(--color-surface-muted)] dark:border-[var(--color-line)] cursor-pointer"
            >
              پیگیری سفارش
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openAccountPage();
              }}
              className="text-right py-2.5 border-b border-[var(--color-surface-muted)] dark:border-[var(--color-line)] cursor-pointer"
            >
              حساب من
            </button>
          </div>
        )}
      </header>

      
      {/* Main Content */}

      {/* یک سطر: آیکون+عدد سفارش · آیکون+عدد بازدید · تایمر تخفیف */}
      {view !== 'admin' && (
        <>
          <MobileStatsBar
            ordersToday={0}
            viewersOnline={0}
            endsAt={discountEndsAt}
            discountLabel={
              settings?.globalDiscount
                ? `تخفیف ${settings.globalDiscount}٪ تا`
                : 'تخفیف ویژه تا'
            }
          />
          <ClaimTrustStrip realStatsLine={trustStatsLine || undefined} />
        </>
      )}
      {orderBadge > 0 && view !== 'admin' && (
        <div className="bg-[var(--color-berry)] text-white text-center text-xs sm:text-sm font-semibold py-2.5 px-4 cursor-pointer" onClick={() => openAccountPage()} role="button">
          {orderBadge > 1
            ? `${String(orderBadge).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])} پیام جدید درباره سفارش‌ها — برای مشاهده ضربه بزنید`
            : 'وضعیت سفارش شما تغییر کرد — حساب من را باز کنید'}
        </div>
      )}

      {/* پاپ‌آپ پیشنهاد ویژه باشگاه مشتریان */}
      {clubOfferOpen && view === 'store' && (
        <div
          className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="club-offer-title"
          onClick={() => setClubOfferOpen(false)}
        >
          <div
            className="relative w-full sm:max-w-md bg-white dark:bg-[var(--color-surface)] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[var(--color-line)] overflow-hidden animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-l from-[var(--color-berry)] to-[var(--color-berry)] px-5 pt-5 pb-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-white/80 mb-1">پیشنهاد ویژه</p>
                  <h2 id="club-offer-title" className="text-lg font-extrabold leading-snug">
                    باشگاه مشتریان باربی‌باش
                  </h2>
                </div>
                <button
                  type="button"
                  className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
                  aria-label="بستن"
                  onClick={() => setClubOfferOpen(false)}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-white/90 mt-2 leading-relaxed">
                عضو شوید، دوستان را معرفی کنید و تخفیف مادام‌العمر بگیرید.
              </p>
            </div>

            <div className="px-5 py-4 space-y-3 text-sm text-[var(--color-ink)]">
              <p className="text-xs font-bold text-[var(--color-berry)]">نحوه امتیازگیری و تخفیف</p>
              <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                <li className="flex gap-2">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-[var(--color-berry)]/15 text-[var(--color-berry)] text-[10px] font-bold flex items-center justify-center">۱</span>
                  <span>با ثبت‌نام در باشگاه، حساب شما برای پیگیری سفارش و بارگذاری فیش فعال می‌شود.</span>
                </li>
                <li className="flex gap-2">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-[var(--color-berry)]/15 text-[var(--color-berry)] text-[10px] font-bold flex items-center justify-center">۲</span>
                  <span>
                    با هر معرفی موفق یک <strong className="text-[var(--color-ink)]">امتیاز</strong> می‌گیرید
                    (امتیاز برابر تعداد کسانی است که با کد شما عضو شده‌اند).
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-[var(--color-berry)]/15 text-[var(--color-berry)] text-[10px] font-bold flex items-center justify-center">۳</span>
                  <span>
                    برای هر معرفی تأییدشده حدود <strong className="text-[var(--color-ink)]">۱٪ تخفیف</strong> برای شما
                    و <strong className="text-[var(--color-ink)]">۱٪</strong> برای عضو جدید اضافه می‌شود
                    (سقف تقریبی ۳۰٪).
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-[var(--color-berry)]/15 text-[var(--color-berry)] text-[10px] font-bold flex items-center justify-center">۴</span>
                  <span>لینک و کد معرف را از «حساب من» کپی کنید و برای دوستان بفرستید.</span>
                </li>
              </ul>
              <p className="text-[11px] text-[var(--color-ink-muted)] border-t border-[var(--color-line)] pt-3 leading-relaxed">
                پس از ثبت‌نام، در صورت نیاز تأیید ادمین انجام می‌شود؛ سپس تخفیف روی سفارش‌ها اعمال می‌گردد.
              </p>
            </div>

            <div className="px-5 pb-5 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                className="flex-1 h-11 rounded-xl bg-[var(--color-berry)] text-white text-sm font-bold cursor-pointer"
                onClick={() => {
                  setClubOfferOpen(false);
                  try {
                    localStorage.setItem('barbibash_club_offer_dismissed_v1', '1');
                  } catch {
                    /* ignore */
                  }
                  openAccountPage();
                }}
              >
                عضویت / ورود به باشگاه
              </button>
              <button
                type="button"
                className="h-11 px-4 rounded-xl border border-[var(--color-line)] text-xs font-semibold text-[var(--color-ink-muted)] cursor-pointer"
                onClick={() => {
                  setClubOfferOpen(false);
                  try {
                    localStorage.setItem('barbibash_club_offer_dismissed_v1', '1');
                  } catch {
                    /* ignore */
                  }
                }}
              >
                فعلاً نه
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        {view === 'admin' ? (
          <Suspense
            fallback={
              <div className="max-w-7xl mx-auto px-5 py-20 text-center text-sm text-[var(--color-ink-muted)]">
                در حال بارگذاری پنل مدیریت…
              </div>
            }
          >
            <AdminPanel
              products={products}
              categories={categories}
              articles={articles}
              settings={settings!}
              onDataChange={loadStore}
              onExit={() => { setView('store'); window.history.replaceState(null, '', '/'); }}
              onNotify={showToast}
            />
          </Suspense>
        ) : (
          <>
            {/* Section 1: Cinematic Full-Bleed Storefront Campaign Banner */}
            <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pt-4 pb-6 lg:pt-6 lg:pb-8">
              <div className="relative rounded-3xl overflow-hidden bg-[var(--color-canvas)] min-h-[220px] sm:min-h-[280px] lg:min-h-[320px] flex items-center shadow-2xl shadow-[var(--color-berry)]/15">
                <HeroComposition />

                <div className="relative z-10 w-full max-w-2xl p-5 sm:p-10 lg:p-14 flex flex-col items-start gap-4 sm:gap-5 animate-fade-up">
                  <p className="text-xs sm:text-[13px] font-medium tracking-wide text-[var(--color-berry-soft)]">
                    {settings.heroKicker}
                  </p>
                  <h1 className="text-[clamp(2rem,3.8vw,3.35rem)] font-bold text-white leading-[1.24] text-balance drop-shadow-xs">
                    {settings.heroTitle}
                  </h1>
                  <p className="text-[14px] sm:text-[15.5px] text-[var(--color-surface-muted)] leading-[1.9] max-w-lg">
                    {settings.heroSubtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-6 pt-2">
                    <button
                      type="button"
                      onClick={() => scrollToSection('products')}
                      className="tag-shimmer px-7 py-3.5 rounded-xl bg-gradient-to-l from-[var(--color-berry)] to-[var(--color-berry)] hover:from-[var(--color-berry-hover)] hover:to-[var(--color-berry)] text-white text-sm font-semibold inline-flex items-center gap-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[var(--color-berry)]/35 active:scale-[0.98] whitespace-nowrap shadow-lg shadow-black/25 cursor-pointer"
                    >
                      <span>مشاهده محصولات</span>
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={openAdvisorPage}
                      className="text-sm font-semibold text-[var(--color-berry-soft)] border-b border-[var(--color-berry-soft)]/70 hover:border-white hover:text-white pb-1 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      شروع مشاوره هوشمند
                    </button>
                  </div>
                </div>
              </div>

              {/* trust strip hidden */}
{/* Flagship Quick-Look Trio */}
              {false && flagshipProducts.length > 0 && (
                <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                  {flagshipProducts.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openProductPage(item)}
                      style={{ animationDelay: `${idx * 70}ms` }}
                      className="animate-card-rise group flex items-center gap-4 p-3.5 rounded-2xl bg-white dark:bg-[var(--color-surface)] border border-[var(--color-line)] hover:border-[var(--color-berry)]/60 hover:-translate-y-1 hover:shadow-lg hover:shadow-[var(--color-berry)]/10 transition-all duration-200 text-right cursor-pointer"
                    >
                      <div className="w-24 h-20 rounded-xl overflow-hidden bg-white border border-[var(--color-berry-soft)] shrink-0 transition-transform duration-300 group-hover:scale-105">
                        <StudioVessel
                          theme={item.vesselTheme}
                          imageUrl={item.imageUrl}
                          alt={item.name}
                          sku={item.sku}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[11px] text-[var(--color-berry)] dark:text-[var(--color-berry)] font-semibold">
                          {getProductTags(item)[0] || 'انتخاب ویژه'}
                        </p>
                        <p className="text-sm font-bold text-[var(--color-ink)] dark:text-[var(--color-ink)] truncate group-hover:text-[var(--color-berry)] transition-colors">
                          {item.name}
                        </p>
                        <p className="text-xs font-semibold text-[var(--color-ink-muted)] dark:text-[var(--color-line)] tabular-nums">
                          {formatToman(item.price)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
{/* Section 2: Featured Catalog */}
            <section id="products" tabIndex={-1} className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pb-12 space-y-5 outline-none">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                    مجموعه منتخب باربی باش
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] dark:text-[var(--color-ink)]">
                    محصولات سلامت و مراقبت
                  </h2>
                </div>

                {/* Search (with instant dropdown), origin, stock, sort & compare */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div ref={searchContainerRef} className="relative flex-1 sm:flex-none sm:w-64">
                    <Search className="w-4 h-4 text-[var(--color-ink-subtle)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      value={searchQuery}
                      onFocus={() => setSearchFocused(true)}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setSearchFocused(true);
                      }}
                      placeholder="جستجوی محصول، کشور یا کد..."
                      className="w-full pr-9 pl-8 py-2 text-xs rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] text-[var(--color-ink)] dark:text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-berry)]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="پاک کردن جستجو"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)] dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Instant Search Preview Dropdown */}
                    {searchFocused && searchQuery.trim().length > 0 && (
                      <div className="absolute right-0 left-0 top-full mt-1.5 z-30 rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] shadow-xl overflow-hidden">
                        {instantMatches.length === 0 ? (
                          <p className="px-4 py-3 text-xs text-[var(--color-ink-muted)]">
                            نتیجه‌ای برای «{searchQuery}» یافت نشد.
                          </p>
                        ) : (
                          <div className="divide-y divide-[var(--color-berry-soft)] dark:divide-[var(--color-line)]">
                            {instantMatches.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  setActiveProduct(item);
                                  setSearchFocused(false);
                                }}
                                className="w-full px-3 py-2.5 flex items-center gap-3 text-right hover:bg-[var(--color-surface-muted)] dark:hover:bg-[var(--color-surface-muted)] transition-colors cursor-pointer"
                              >
                                <div className="w-11 h-9 rounded-md overflow-hidden border border-[var(--color-line)] shrink-0 bg-[var(--color-surface)] dark:bg-[var(--color-surface-muted)]">
                                  <StudioVessel
                                    theme={item.vesselTheme}
                                    imageUrl={item.imageUrl}
                                    alt={item.name}
                                    sku={item.sku}
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-[var(--color-ink)] dark:text-[var(--color-ink)] truncate">
                                    {item.name}
                                  </p>
                                  <p className="text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                                    {formatToman(item.price)}
                                    {!item.inStock || item.stock <= 0 ? ' · ناموجود' : ''}
                                  </p>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {availableOrigins.length > 0 && (
                    <select
                      value={selectedOrigin}
                      onChange={(e) => setSelectedOrigin(e.target.value)}
                      aria-label="فیلتر کشور سازنده"
                      className="px-3 py-2 text-xs font-medium rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] text-[var(--color-ink)] dark:text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-berry)]"
                    >
                      <option value="all">همه کشورها</option>
                      {availableOrigins.map((origin) => (
                        <option key={origin} value={origin}>
                          {origin}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] text-[var(--color-ink-subtle)]">سقف قیمت:</span>
                      {[
                        { label: 'همه', value: null },
                        { label: 'تا ۱.۵ میلیون', value: 1500000 },
                        { label: 'تا ۲.۵ میلیون', value: 2500000 },
                        { label: 'تا ۳.۵ میلیون', value: 3500000 },
                      ].map((opt) => (
                        <button
                          key={String(opt.value)}
                          type="button"
                          onClick={() => setPriceMax(opt.value)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border cursor-pointer ${
                            priceMax === opt.value
                              ? 'bg-[var(--color-berry)] text-white border-[var(--color-berry)]'
                              : 'border-[var(--color-line)] text-[var(--color-ink-muted)] hover:border-[var(--color-berry)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    aria-label="مرتب‌سازی محصولات"
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] text-[var(--color-ink)] dark:text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-berry)]"
                  >
                    <option value="featured">پیشنهاد ویژه</option>
                    <option value="price-asc">ارزان‌ترین</option>
                    <option value="price-desc">گران‌ترین</option>
                      <option value="discount-desc">بیشترین تخفیف</option>
                      <option value="newest">جدیدترین</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] text-[var(--color-ink)] dark:text-[var(--color-ink)] hover:border-[var(--color-berry)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5 text-[var(--color-berry)] dark:text-[var(--color-berry)]" />
                    <span className="tabular-nums">
                      مقایسه{compareIds.length > 0 ? ` (${toPersianDigits(compareIds.length)})` : ''}
                    </span>
                  </button>
                </div>
              </div>

              {/* Curated collection tabs: پرفروش / محبوب / تخفیف ویژه */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-line)] pb-3">
                <div className="flex items-center gap-6 overflow-x-auto max-w-full">
                  {(
                    [
                      { id: 'all', label: 'همه مجموعه‌ها', count: publishedProducts.length },
                      { id: 'پرفروش', label: 'پرفروش‌ها', count: tagCounts['پرفروش'] },
                      { id: 'محبوب', label: 'محبوب مشتریان', count: tagCounts['محبوب'] },
                      { id: 'تخفیف ویژه', label: 'تخفیف ویژه', count: tagCounts['تخفیف ویژه'] },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedTag(item.id)}
                      className={`relative pb-2 -mb-[13px] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedTag === item.id
                          ? 'text-[var(--color-berry)] border-b-2 border-[var(--color-berry)]'
                          : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] border-b-2 border-transparent'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="mr-1.5 text-[11px] font-normal opacity-75 tabular-nums">
                        ({toPersianDigits(item.count)})
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Category filter bar + In-stock toggle (sticky) */}
              <div className="bb-filter-sticky flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-1.5 p-1 bg-[var(--color-surface-muted)] rounded-lg overflow-x-auto max-w-full">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedCategory === 'all'
                        ? 'bg-[var(--color-berry)] text-white shadow-sm'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-white/60 dark:hover:bg-black/20'
                    }`}
                  >
                    همه محصولات
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedCategory === cat.id
                          ? 'bg-[var(--color-berry)] text-white shadow-sm'
                          : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-white/60 dark:hover:bg-black/20'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--color-ink-muted)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={onlyInStock}
                      onChange={(e) => setOnlyInStock(e.target.checked)}
                      className="w-4 h-4 accent-[var(--color-berry)] rounded cursor-pointer"
                    />
                    <span>فقط کالاهای موجود</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setOnlyWishlist((v) => !v)}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      onlyWishlist
                        ? 'text-[var(--color-berry)]'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${onlyWishlist ? 'fill-current' : ''}`} />
                    <span className="tabular-nums">
                      علاقه‌مندی‌ها{wishlistIds.length > 0 ? ` (${toPersianDigits(wishlistIds.length)})` : ''}
                    </span>
                  </button>
                </div>
              </div>

              {/* Uniform 3-column Product Grid */}
              {filteredProducts.length === 0 ? (
                <div className="py-16 px-4 text-center bg-[var(--color-surface)] rounded-2xl border border-[var(--color-line)] space-y-3">
                  <p className="text-sm font-semibold text-[var(--color-ink)]">
                    محصولی با این مشخصات پیدا نشد.
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)] max-w-sm mx-auto leading-relaxed">
                    فیلترها را تغییر دهید یا همه محصولات را ببینید تا گزینه‌های بیشتری پیدا کنید.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="bb-btn bb-btn-primary text-xs mx-auto"
                  >
                    نمایش همه محصولات
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
                  {visibleProducts.map((product, idx) => {
                    const catLabel =
                      categories.find((c) => c.id === product.category)?.shortLabel || product.category;
                    const discount = calcDiscountPercent(product.price, product.compareAtPrice);
                    const available = product.inStock && product.stock > 0;
                    const isCompared = compareIds.includes(product.id);
                    const isWished = wishlistIds.includes(product.id);
                    const rating = ratingMap[product.id];
                    const productTags = getProductTags(product);

                    return (
                      <article
                        key={product.id}
                        style={{ animationDelay: `${Math.min(idx % 9, 8) * 45}ms` }}
                        className="animate-card-rise group bg-white dark:bg-[var(--color-surface)] rounded-2xl border border-[var(--color-line)] overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1.5 hover:border-[var(--color-berry)]/55 hover:shadow-xl hover:shadow-[var(--color-berry)]/12"
                      >
                        <div className="relative aspect-[4/3] w-full bg-white border-b border-[var(--color-berry-soft)] dark:border-[var(--color-line)] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => openProductPage(product)}
                            className="w-full h-full block cursor-pointer transition-transform duration-500 ease-out group-hover:scale-105"
                          >
                            <StudioVessel
                              theme={product.vesselTheme}
                              imageUrl={product.imageUrl}
                              alt={product.name}
                              sku={product.sku}
                            />
                          </button>
                          {productTags.length > 0 && (
                            <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 flex flex-col items-start gap-1.5 max-w-[72%]">
                              {productTags.slice(0, 2).map((tag) => (
                                <span
                                  key={tag}
                                  className={getTagBadgeClasses(tag)}
                                >
                                  {tag}
                                </span>
                              ))}
                              {productTags.length > 2 && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--color-ink)]/85 text-white tabular-nums shadow-sm">
                                  +{toPersianDigits(productTags.length - 2)}
                                </span>
                              )}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleWishlist(product.id)}
                            aria-label={isWished ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
                            className={`absolute top-2.5 left-2.5 z-10 w-8 h-8 rounded-full border flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer bg-white/95 shadow-xs ${
                              isWished
                                ? 'border-[var(--color-berry)] text-[var(--color-berry)] animate-heart-pop'
                                : 'border-[var(--color-line)] text-[var(--color-ink-subtle)] hover:border-[var(--color-berry)] hover:text-[var(--color-berry)]'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        <div className="p-5 flex-1 flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)] dark:text-[var(--color-line)]">
                            <span className="truncate">
                              {catLabel}
                              {product.origin ? ` · ${product.origin}` : ''}
                              {product.packCount ? ` · ${product.packCount}` : ''}
                            </span>
                            {!available && (
                              <span className="text-[var(--color-berry)] dark:text-[var(--color-berry)] font-medium shrink-0">
                                ناموجود
                              </span>
                            )}
                            {available && product.stock > 0 && product.stock <= 5 && (
                              <span className="text-amber-700 dark:text-amber-300 font-medium shrink-0">
                                فقط {toPersianDigits(product.stock)} عدد
                              </span>
                            )}
                            {available && discount !== null && (
                              <span className="text-[var(--color-berry)] dark:text-[var(--color-berry)] font-bold tabular-nums shrink-0">
                                {toPersianDigits(discount)}٪ تخفیف
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openProductPage(product)}
                            className="text-right space-y-1.5 cursor-pointer"
                          >
                            <h3 className="text-base font-bold text-[var(--color-ink)] dark:text-[var(--color-ink)] group-hover:text-[var(--color-berry)] dark:group-hover:text-[var(--color-berry)] transition-colors leading-snug">
                              {product.name}
                            </h3>
                            {rating && (
                              <div className="flex items-center gap-1 text-[11px] text-[var(--color-ink-muted)]">
                                <Star className="w-3 h-3 fill-[var(--color-warning)] text-[var(--color-warning)]" />
                                <span className="font-semibold text-[var(--color-ink)] dark:text-[var(--color-ink)] tabular-nums">
                                  {toPersianDigits(rating.avg.toFixed(1))}
                                </span>
                                <span>({toPersianDigits(rating.count)})</span>
                              </div>
                            )}
                            <p className="text-xs text-[var(--color-ink-muted)] dark:text-[var(--color-ink-subtle)] leading-relaxed line-clamp-2">
                              {product.shortDescription}
                            </p>
                          </button>

                          <div className="mt-auto pt-4 border-t border-[var(--color-berry-soft)] dark:border-[var(--color-line)] flex items-center justify-between gap-2">
                            <div>
                              <p className="text-[15px] font-bold text-[var(--color-ink)] dark:text-[var(--color-ink)] tabular-nums">
                                {product.variants && product.variants.length > 1
                                  ? `از ${formatToman(Math.min(...product.variants.map((v) => v.price)))}`
                                  : formatToman(product.price)}
                              </p>
                              {product.variants && product.variants.length > 1 ? (
                                <p className="text-[11px] font-medium text-[var(--color-berry)] dark:text-[var(--color-berry)]">
                                  {toPersianDigits(product.variants.length)} گزینه قابل انتخاب
                                </p>
                              ) : (
                                product.compareAtPrice &&
                                product.compareAtPrice > product.price && (
                                  <p className="text-[11px] text-[var(--color-ink-subtle)] line-through tabular-nums">
                                    {formatToman(product.compareAtPrice)}
                                  </p>
                                )
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleCompareProduct(product.id)}
                                title={isCompared ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
                                aria-label={isCompared ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
                                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                                  isCompared
                                    ? 'border-[var(--color-berry)] bg-[var(--color-berry)]/10 text-[var(--color-berry)] dark:text-[var(--color-berry)]'
                                    : 'border-[var(--color-line)] text-[var(--color-ink-subtle)] hover:border-[var(--color-berry)] hover:text-[var(--color-berry)]'
                                }`}
                              >
                                <Scale className="w-3.5 h-3.5" />
                              </button>
                              {cart.some((c) => c.productId === product.id) ? (
                                <button
                                  type="button"
                                  onClick={() => setCartOpen(true)}
                                  className="px-4 py-2 rounded-xl border border-[var(--color-berry)] text-[var(--color-berry)] hover:bg-[var(--color-berry)] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap cursor-pointer"
                                >
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                  <span>مشاهده سبد</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!available}
                                  onClick={() =>
                                    handleAddToCart(product.id, product.variants?.[0]?.id, 1)
                                  }
                                  className="px-4 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] hover:border-[var(--color-berry)] hover:bg-gradient-to-l hover:from-[var(--color-berry)] hover:to-[var(--color-berry)] hover:text-white active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-[var(--color-ink)] dark:text-[var(--color-ink)] inline-flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>افزودن</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {filteredProducts.length > visibleProducts.length && (
                <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 6)}
                    className="px-6 py-2.5 rounded-lg border border-[var(--color-berry)] text-[var(--color-berry)] dark:text-[var(--color-berry)] hover:bg-[var(--color-berry)] hover:text-white text-xs font-semibold transition-colors cursor-pointer tabular-nums"
                  >
                    نمایش محصولات بیشتر ({toPersianDigits(visibleProducts.length)} از {toPersianDigits(filteredProducts.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredProducts.length)}
                    className="text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] dark:hover:text-white underline cursor-pointer"
                  >
                    نمایش همه {toPersianDigits(filteredProducts.length)} محصول
                  </button>
                </div>
              )}
            </section>

            {/* Section 3: Interactive Luxury Curated Ritual Builder */}
            {/* RitualBuilder hidden for shorter homepage */}

            {/* Section 4: Editorial Authenticity & Transparency Story */}
            {/* AuthenticitySection moved off homepage */}

            {/* Section 5: Smart BMI & AI Wellness Advisor */}
            {/* SuccessStories moved off homepage for cleaner purchase path */}

            <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={openAdvisorPage}
                  className="text-right rounded-2xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-5 sm:p-6 hover:border-[var(--color-berry)]/50 transition-colors cursor-pointer group"
                >
                  <p className="text-xs font-medium text-[var(--color-berry)] mb-1">ابزار تخصصی</p>
                  <p className="text-base font-bold text-[var(--color-ink)] dark:text-white group-hover:text-[var(--color-berry)] transition-colors">
                    مشاور هوشمند تناسب اندام
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-2 leading-relaxed">
                    محاسبه BMI، کالری و پیشنهاد محصول مناسب — در صفحه اختصاصی
                  </p>
                  <span className="inline-block mt-3 text-xs font-semibold text-[var(--color-berry)]">ورود به مشاور ←</span>
                </button>
                <button
                  type="button"
                  onClick={openJournalPage}
                  className="text-right rounded-2xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-5 sm:p-6 hover:border-[var(--color-berry)]/50 transition-colors cursor-pointer group"
                >
                  <p className="text-xs font-medium text-[var(--color-berry)] mb-1">محتوا و آموزش</p>
                  <p className="text-base font-bold text-[var(--color-ink)] dark:text-white group-hover:text-[var(--color-berry)] transition-colors">
                    مجله سلامت
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-2 leading-relaxed">
                    همه مقالات علمی و کاربردی در یک صفحه — بدون شلوغی صفحه اصلی
                  </p>
                  <span className="inline-block mt-3 text-xs font-semibold text-[var(--color-berry)]">مشاهده مقالات ←</span>
                </button>
              </div>
            </section>


            {/* Section 4: Editorial Journal for Organic Visitor Growth */}
            
            {false && recentIds.length > 0 && (
              <section className="space-y-4 no-print" aria-label="بازدیدهای اخیر">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-berry)]">ادامه بازدید</p>
                    <h2 className="text-xl font-bold text-[var(--color-ink)] dark:text-[var(--color-ink)]">بازدیدهای اخیر شما</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRecentIds([])}
                    className="text-xs text-[var(--color-ink-subtle)] hover:text-[var(--color-berry)] cursor-pointer"
                  >
                    پاک کردن
                  </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
                  {recentIds
                    .map((id) => publishedProducts.find((p) => p.id === id))
                    .filter((p): p is Product => Boolean(p))
                    .slice(0, 8)
                    .map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => openProductPage(product)}
                        className="min-w-[140px] max-w-[140px] p-3 rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] text-right hover:border-[var(--color-berry)] cursor-pointer"
                      >
                        <div className="w-full h-20 rounded-lg overflow-hidden mb-2 bg-[var(--color-surface-muted)]">
                          <StudioVessel theme={product.vesselTheme} imageUrl={product.imageUrl} alt={product.name} sku={product.sku} />
                        </div>
                        <p className="text-[11px] font-semibold line-clamp-2 text-[var(--color-ink)] dark:text-white">{product.name}</p>
                        <p className="text-[11px] text-[var(--color-berry)] font-bold mt-1">{formatToman(product.price)}</p>
                      </button>
                    ))}
                </div>
              </section>
            )}

            {/* homepage journal grid removed; use /journal CTA cards above */}
          </>
        )}
      </main>

      <footer className="border-t border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] no-print">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[var(--color-ink)] dark:text-[var(--color-ink)]">{settings.brandName}</p>
              <p className="text-[11px] text-[var(--color-ink-subtle)] leading-relaxed max-w-md">
                بدون عوارض آزاردهنده · بدون بازگشت وزن با مصرف منظم · تضمین بهترین قیمت · مکمل غذایی است.
              </p>
            </div>
            <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[var(--color-ink-muted)]">
              <button type="button" onClick={() => scrollToSection('products')} className="hover:text-[var(--color-berry)] cursor-pointer">فروشگاه</button>
              <button type="button" onClick={openAdvisorPage} className="hover:text-[var(--color-berry)] cursor-pointer">مشاور هوشمند</button>
              <button type="button" onClick={openJournalPage} className="hover:text-[var(--color-berry)] cursor-pointer">مجله</button>
              <button type="button" onClick={() => setTrackOpen(true)} className="hover:text-[var(--color-berry)] cursor-pointer">پیگیری سفارش</button>
              <button type="button" onClick={() => { openAccountPage(); }} className="font-semibold text-[var(--color-berry)] hover:underline cursor-pointer text-[var(--color-berry)] hover:underline cursor-pointer">حساب من</button>
              <button type="button" onClick={() => openInfoModal('faq')} className="hover:text-[var(--color-berry)] cursor-pointer">سوالات متداول</button>
            </nav>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[var(--color-line)] pt-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {settings.whatsappNumber ? (
                <a
                  href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[var(--color-berry)] hover:underline"
                >
                  واتساپ
                </a>
              ) : null}
              {settings.instagramHandle ? (
                <a
                  href={`https://instagram.com/${settings.instagramHandle.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--color-berry)] text-[var(--color-ink-muted)]"
                >
                  اینستاگرام
                </a>
              ) : null}
              {settings.telegramHandle ? (
                <a
                  href={`https://t.me/${settings.telegramHandle.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--color-berry)] text-[var(--color-ink-muted)]"
                >
                  تلگرام
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[var(--color-ink-subtle)] hover:text-[var(--color-berry)] cursor-pointer"
                aria-label="تغییر تم"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-[11px] text-[var(--color-ink-subtle)]">
              © {toPersianDigits(1405)} {settings.brandName}
            </p>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers — محصول/مقاله در شاخه صفحه مستقل رندر می‌شوند */}

      <CompareModal
        open={compareOpen}
        products={compareProducts}
        allProducts={publishedProducts}
        categories={categories}
        onClose={() => setCompareOpen(false)}
        onToggleProduct={toggleCompareProduct}
        onAddToCart={handleAddToCart}
      />

<AboutFaqModal
        key={infoModalTab}
        open={infoModalOpen}
        initialTab={infoModalTab}
        settings={settings}
        onClose={() => setInfoModalOpen(false)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        products={products}
        settings={settings}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderCreated={handleOrderCreated}
      />

      <OrderTrackModal open={trackOpen} onClose={() => setTrackOpen(false)} />

      {settings?.whatsappNumber ? (
        <FloatingWhatsApp
          phone={settings.whatsappNumber.replace(/\D/g, '')}
          cartCount={cartCount}
          cartTotal={cartTotal}
          cartLines={cartLines}
          brandName={settings.brandName || 'باربی باش'}
          currentPage={activeProduct ? 'product' : activeArticle ? 'article' : cartOpen ? 'cart' : 'home'}
          productName={activeProduct?.name}
        />
      ) : null}

      {/* Exit-intent popup for desktop */}
      {settings?.whatsappNumber ? (
        <ExitIntentPopup
          phone={settings.whatsappNumber.replace(/\D/g, '')}
          enabled={view === 'store' && !cartOpen}
          discountText={settings.globalDiscount ? `${settings.globalDiscount}٪ تخفیف ویژه برای سفارش امروز` : '۵٪ تخفیف ویژه برای سفارش امروز'}
        />
      ) : null}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-5 py-2.5 rounded-lg bg-[var(--color-ink)] dark:bg-[var(--color-ink)] text-white dark:text-[var(--color-canvas)] text-xs font-medium shadow-lg animate-panel-rise whitespace-nowrap no-print">
          {toast}
        </div>
      )}
    </div>
  );
}

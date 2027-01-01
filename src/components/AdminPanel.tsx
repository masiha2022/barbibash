import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crop,
  Download,
  Edit3,
  Eye,
  EyeOff,
  GitMerge,
  Loader2,
  LogOut,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
  ImagePlus,
} from 'lucide-react';
import {
  ADMIN_UNAUTHORIZED_EVENT,
  api,
  downloadAuthedFile,
  getStoredAdminToken,
  setStoredAdminToken,
} from '../api';
import type {
  AdminHealthSummary,
  AnalyticsData,
  Article,
  CategoryId,
  CategoryInfo,
  Coupon,
  Order,
  OrderStatus,
  PriceLogEntry,
  Product,
  ProductVariant,
  RestockAlert,
  Review,
  StoreSettings,
  VesselTheme,
} from '../types';
import {
  calcDiscountPercent,
  formatDateFa,
  formatToman,
  getProductTags,
  PRODUCT_TAGS,
  toPersianDigits,
} from '../utils/format';
import { StudioVessel } from './StudioVessel';
import { AdminReferralPanel } from './AdminReferralPanel';
import { ImageCropModal } from './ImageCropModal';
import { IMAGE_SPECS, assessProductImage, fileToOptimizedDataUrl } from '../utils/imageOptimize';
import {
  analyzeCatalog,
  suggestCatalogGaps,
  formatBandRange,
  type PricePosition,
} from '../utils/marketPricing';
import {
  COMPETITOR_CATALOG,
  loadWatchlist,
  saveWatchlist,
  suggestCompetitors,
  tierLabel,
  scoreUnknownDomain,
  scoreUnknownDomainRelaxed,
  CLAIMS_NEUTRAL_POLICY,
  upsertCustomCompetitor,
  removeCustomCompetitor,
  findCompetitorById,
  findCompetitorByDomain,
  getFullCatalog,
  loadApprovedSources,
  loadRejectedSources,
  loadPendingSources,
  approveCompetitorSource,
  rejectCompetitorSource,
  restoreToPending,
  removeFromApproved,
  removeFromRejected,
  updateSourceRecord,
  runAutoDiscovery,
  ensureDiscoverySeeded,
  type CompetitorProfile,
  type CompetitorSourceRecord,
  type DomainScanResult,
  type CompetitorProductHit,
} from '../utils/competitorIntel';

interface AdminPanelProps {
  products: Product[];
  categories: CategoryInfo[];
  articles: Article[];
  settings: StoreSettings;
  onDataChange: () => Promise<void>;
  onExit: () => void;
  onNotify: (message: string) => void;
}

const VESSEL_OPTIONS: Array<{ id: VesselTheme; label: string }> = [
  { id: 'emerald-bottle', label: 'شیشه زمردی' },
  { id: 'sage-tin', label: 'قوطی سبز مریم‌گلی' },
  { id: 'ivory-jar', label: 'جار سرامیکی عاجی' },
  { id: 'blush-jar', label: 'جار رز ملایم' },
  { id: 'amber-dropper', label: 'قطره‌چکان کهربایی' },
  { id: 'charcoal-bottle', label: 'شیشه ذغالی مات' },
];

const ORDER_STATUS_OPTIONS: Array<{ id: OrderStatus; label: string }> = [
  { id: 'pending', label: 'در انتظار تایید' },
  { id: 'confirmed', label: 'تایید شده — منتظر فیش' },
  { id: 'payment_review', label: 'بررسی فیش' },
  { id: 'ready_to_ship', label: 'آماده ارسال' },
  { id: 'shipped', label: 'ارسال شده' },
  { id: 'delivered', label: 'تحویل شده' },
  { id: 'cancelled', label: 'لغو شده' },
];

export function AdminPanel({
  products,
  categories,
  articles,
  settings,
  onDataChange,
  onExit,
  onNotify,
}: AdminPanelProps) {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [tab, setTab] = useState<
    | 'dashboard'
    | 'products'
    | 'orders'
    | 'engagement'
    | 'analytics'
    | 'competitors'
    | 'articles'
    | 'settings'
    | 'referral'
  >('dashboard');
  const [toolsOpen, setToolsOpen] = useState(false);
  const [competitorStep, setCompetitorStep] = useState<1 | 2 | 3>(1);

  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [receiptPreview, setReceiptPreview] = useState<{ url: string; code: string; id: string } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [alerts, setAlerts] = useState<RestockAlert[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [priceLogs, setPriceLogs] = useState<PriceLogEntry[]>([]);
  const [health, setHealth] = useState<AdminHealthSummary | null>(null);

  // Inline quick price edit & bulk pricing
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');
  const [compareDraft, setCompareDraft] = useState('');
  const [discountDraft, setDiscountDraft] = useState('');
  const [stockDraft, setStockDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [globalDiscountDraft, setGlobalDiscountDraft] = useState(String(settings.globalDiscount ?? 0));
  const [globalDiscountLoading, setGlobalDiscountLoading] = useState(false);
  const [bulkCat, setBulkCat] = useState('all');
  const [bulkDirection, setBulkDirection] = useState<'increase' | 'decrease'>('increase');
  const [bulkPercent, setBulkPercent] = useState('10');
  const [mergingDupes, setMergingDupes] = useState(false);
  const [bulkKwLoading, setBulkKwLoading] = useState(false);
  const [updatingTagsId, setUpdatingTagsId] = useState<string | null>(null);

  // Admin products filters
  const [adminSearch, setAdminSearch] = useState('');
  const [adminFilterCat, setAdminFilterCat] = useState<'all' | CategoryId>('all');
  const [adminFilterTag, setAdminFilterTag] = useState<string>('all');
  const [adminFilterStock, setAdminFilterStock] = useState<'all' | 'in' | 'low' | 'out'>('all');
  const [adminFilterPublished, setAdminFilterPublished] = useState<'all' | 'published' | 'draft'>('all');
  const [adminSort, setAdminSort] = useState<'default' | 'price-asc' | 'price-desc' | 'discount-desc' | 'stock-asc'>('default');

  // Manual multi-product merge (variants / highest price)
  const [selectedMergeIds, setSelectedMergeIds] = useState<string[]>([]);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [mergeMode, setMergeMode] = useState<'variants' | 'highest'>('variants');
  const [mergePrimaryId, setMergePrimaryId] = useState('');
  const [mergeName, setMergeName] = useState('');
  const [mergeVariantLabels, setMergeVariantLabels] = useState<Record<string, string>>({});
  const [mergeSaving, setMergeSaving] = useState(false);

  // Product modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formName, setFormName] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formCategory, setFormCategory] = useState<CategoryId>('slim');
  const [formOrigin, setFormOrigin] = useState('');
  const [formPackCount, setFormPackCount] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formComparePrice, setFormComparePrice] = useState('');
  const [formDiscountPercent, setFormDiscountPercent] = useState('');
  const [formStock, setFormStock] = useState('15');
  const [formTags, setFormTags] = useState<string[]>([]);
  const [formVariants, setFormVariants] = useState<ProductVariant[]>([]);
  const [formVessel, setFormVessel] = useState<VesselTheme>('emerald-bottle');
  const [formGallery, setFormGallery] = useState<string[]>([]);
  /** Index of the image shown as catalog cover (imageUrl) */
  const [formPrimaryIndex, setFormPrimaryIndex] = useState(0);
  const [cropTarget, setCropTarget] = useState<{ index: number; src: string } | null>(null);
  const [formShortDesc, setFormShortDesc] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formBenefits, setFormBenefits] = useState('');
  const [formIngredients, setFormIngredients] = useState('');
  const [formUsage, setFormUsage] = useState('');
  const [formSafety, setFormSafety] = useState('');
  const [formSeoMeta, setFormSeoMeta] = useState('');
  const [formKeywords, setFormKeywords] = useState('');
  const [formFeatured, setFormFeatured] = useState(false);
  const [formPublished, setFormPublished] = useState(true);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [aiCopyLoading, setAiCopyLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Coupons form
  const [cpnCode, setCpnCode] = useState('');
  const [cpnPercent, setCpnPercent] = useState('10');
  const [cpnMaxUses, setCpnMaxUses] = useState('50');

  // Articles form
  const [artTopic, setArtTopic] = useState('');
  const [artTitle, setArtTitle] = useState('');
  const [artCategory, setArtCategory] = useState('راهنمای خرید');
  const [artReadTime, setArtReadTime] = useState('۳ دقیقه مطالعه');
  const [artExcerpt, setArtExcerpt] = useState('');
  const [artContent, setArtContent] = useState('');
  const [artSeo, setArtSeo] = useState('');
  const [artAiLoading, setArtAiLoading] = useState(false);
  const [artSaving, setArtSaving] = useState(false);
  const [artImageUrl, setArtImageUrl] = useState('');
  const [artUploadingImage, setArtUploadingImage] = useState(false);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [artTopicSuggestions, setArtTopicSuggestions] = useState<
    Array<{ title: string; angle: string; category: string }>
  >([]);
  const [artTopicsLoading, setArtTopicsLoading] = useState(false);
  const [artImageAiLoading, setArtImageAiLoading] = useState(false);
  const [showImageAudit, setShowImageAudit] = useState(false);
  const [competitorWatchIds, setCompetitorWatchIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? loadWatchlist() : ['doctorsalamat']
  );
  const [competitorDomainDraft, setCompetitorDomainDraft] = useState('');
  const [competitorDomainHint, setCompetitorDomainHint] = useState<string | null>(null);
  const [domainScanLoading, setDomainScanLoading] = useState(false);
  const [autoFillImagesLoading, setAutoFillImagesLoading] = useState(false);
  const [autoFillImagesReport, setAutoFillImagesReport] = useState<{
    message: string;
    updated: number;
    skipped: number;
    missing: number;
  } | null>(null);

  /** Resolve competitor image: prefer hit.imageUrl, else extract from product page URL, then import to KV */
  const resolveCompetitorImage = useCallback(async (hit: {
    imageUrl?: string;
    url?: string;
  }): Promise<string | undefined> => {
    let remote = (hit.imageUrl || '').trim();
    if (!remote && hit.url && /^https?:\/\//i.test(hit.url)) {
      try {
        const extracted = await api.extractProductImage(hit.url);
        if (extracted?.imageUrl) remote = extracted.imageUrl;
      } catch {
        /* ignore */
      }
    }
    if (!remote) return undefined;
    try {
      const imported = await api.importRemoteImage(remote);
      if (imported?.url) return imported.url;
    } catch {
      /* keep remote */
    }
    return remote;
  }, []);

  const [domainScanResult, setDomainScanResult] = useState<DomainScanResult | null>(null);
  const [domainScanError, setDomainScanError] = useState<string | null>(null);
  const [selectedScanAdds, setSelectedScanAdds] = useState<Record<number, boolean>>({});
  const [selectedScanEnrich, setSelectedScanEnrich] = useState<Record<number, boolean>>({});
  const [pendingSources, setPendingSources] = useState<CompetitorSourceRecord[]>([]);
  const [approvedSources, setApprovedSources] = useState<CompetitorSourceRecord[]>([]);
  const [rejectedSources, setRejectedSources] = useState<CompetitorSourceRecord[]>([]);
  const [sourceListsTick, setSourceListsTick] = useState(0);
  const [editingSource, setEditingSource] = useState<{
    status: 'pending' | 'approved' | 'rejected';
    id: string;
    name: string;
    domain: string;
    why: string;
  } | null>(null);
  const [uploadWatermark, setUploadWatermark] = useState(false);
  const [lastOptimizePreview, setLastOptimizePreview] = useState<{
    before?: string;
    after: string;
    meta: string;
  } | null>(null);
  const [bulkCopyLoading, setBulkCopyLoading] = useState(false);
  const [cardPreviewProduct, setCardPreviewProduct] = useState<Product | null>(null);
  const [cardPreviewMode, setCardPreviewMode] = useState<'mobile' | 'desktop'>('mobile');

  // Settings & backup
  const [setDraft, setSetDraft] = useState<StoreSettings>(settings);
  const [botTokenDraft, setBotTokenDraft] = useState('');
  const [chatIdDraft, setChatIdDraft] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  useEffect(() => {
    setSetDraft(settings);
    setGlobalDiscountDraft(String(settings.globalDiscount ?? 0));
  }, [settings]);

  const loadAdminData = useCallback(async () => {
    try {
      const [ord, cpn, rev, alt, ana, hlth] = await Promise.all([
        api.listOrders(),
        api.listCoupons(),
        api.listReviews(),
        api.listRestockAlerts(),
        api.getAnalytics(),
        api.getHealth(),
      ]);
      setOrders(ord);
      setCoupons(cpn);
      setReviews(rev);
      setAlerts(alt);
      setAnalytics(ana.analytics);
      setPriceLogs(ana.priceLogs);
      setHealth(hlth);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات پنل مدیریت.');
    }
  }, [onNotify]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setAuthenticated(false);
      setLoginError('نشست مدیریت منقضی شده است؛ لطفاً دوباره وارد شوید.');
      onNotify('نشست مدیریت منقضی شده است؛ برای ذخیره تغییرات دوباره وارد شوید.');
    };
    window.addEventListener(ADMIN_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(ADMIN_UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [onNotify]);

  useEffect(() => {
    const check = async () => {
      if (!getStoredAdminToken()) {
        setAuthenticated(false);
        setAuthChecked(true);
        return;
      }
      try {
        const res = await api.adminMe();
        setAuthenticated(res.authenticated);
        if (res.authenticated) {
          await loadAdminData();
        } else {
          setStoredAdminToken(null);
          setLoginError('نشست مدیریت منقضی شده است؛ لطفاً دوباره وارد شوید.');
        }
      } catch {
        setAuthenticated(false);
      } finally {
        setAuthChecked(true);
      }
    };
    void check();
  }, [loadAdminData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const { token } = await api.adminLogin(loginPassword);
      setStoredAdminToken(token);
      setAuthenticated(true);
      setLoginPassword('');
      await Promise.all([onDataChange(), loadAdminData()]);
      onNotify('وارد پنل مدیریت باربی باش شدید.');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'ورود ناموفق بود.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.adminLogout();
    } catch {
      // ignore
    }
    setStoredAdminToken(null);
    setAuthenticated(false);
    onExit();
  };

  const filteredAdminProducts = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (adminFilterCat !== 'all' && p.category !== adminFilterCat) return false;
      const tags = getProductTags(p);
      const disc = calcDiscountPercent(p.price, p.compareAtPrice) ?? 0;
      if (adminFilterTag === '__none__') {
        if (tags.length > 0) return false;
      } else if (adminFilterTag === '__discounted__') {
        if (disc <= 0 && !tags.includes('تخفیف ویژه')) return false;
      } else if (adminFilterTag !== 'all') {
        if (!tags.includes(adminFilterTag)) return false;
      }
      if (adminFilterStock === 'in' && (!p.inStock || p.stock <= 0)) return false;
      if (adminFilterStock === 'low' && (p.stock <= 0 || p.stock > 5)) return false;
      if (adminFilterStock === 'out' && p.stock > 0) return false;
      if (adminFilterPublished === 'published' && p.published === false) return false;
      if (adminFilterPublished === 'draft' && p.published !== false) return false;
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.origin || '').toLowerCase().includes(q) ||
          (p.keywords || []).some((k) => k.toLowerCase().includes(q)) ||
          tags.some((t) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    if (adminSort === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (adminSort === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (adminSort === 'discount-desc') {
      return [...list].sort(
        (a, b) =>
          (calcDiscountPercent(b.price, b.compareAtPrice) ?? 0) -
          (calcDiscountPercent(a.price, a.compareAtPrice) ?? 0)
      );
    }
    if (adminSort === 'stock-asc') return [...list].sort((a, b) => a.stock - b.stock);
    return list;
  }, [products, adminSearch, adminFilterCat, adminFilterTag, adminFilterStock, adminFilterPublished, adminSort]);

  const hasActiveAdminFilters =
    adminSearch.trim().length > 0 ||
    adminFilterCat !== 'all' ||
    adminFilterTag !== 'all' ||
    adminFilterStock !== 'all' ||
    adminFilterPublished !== 'all' ||
    adminSort !== 'default';

  const resetAdminFilters = () => {
    setAdminSearch('');
    setAdminFilterCat('all');
    setAdminFilterTag('all');
    setAdminFilterStock('all');
    setAdminFilterPublished('all');
    setAdminSort('default');
  };

  const handleModalDiscountPercentChange = (raw: string) => {
    setFormDiscountPercent(raw);
    const cleaned = raw.trim();
    if (!cleaned) {
      if (formComparePrice && Number(formComparePrice) > Number(formPrice || 0)) {
        setFormPrice(formComparePrice);
      }
      setFormComparePrice('');
      setFormTags((prev) => prev.filter((t) => t !== 'تخفیف ویژه'));
      return;
    }
    const pct = Math.max(0, Math.min(90, Number(cleaned) || 0));
    const currentBase = Number(formComparePrice) > 0 ? Number(formComparePrice) : Number(formPrice) || 0;
    if (pct === 0) {
      if (currentBase > 0) setFormPrice(String(Math.round(currentBase)));
      setFormComparePrice('');
      setFormTags((prev) => prev.filter((t) => t !== 'تخفیف ویژه'));
      return;
    }
    if (currentBase > 0) {
      setFormComparePrice(String(Math.round(currentBase)));
      setFormPrice(String(Math.round(currentBase * (1 - pct / 100))));
      setFormTags((prev) => (prev.includes('تخفیف ویژه') ? prev : [...prev, 'تخفیف ویژه']));
    }
  };

  const openNewProductModal = () => {
    setEditingProduct(null);
    setFormName('');
    setFormSku(`BB-${Math.floor(200 + Math.random() * 799)}`);
    setFormCategory('slim');
    setFormOrigin('');
    setFormPackCount('');
    setFormPrice('');
    setFormComparePrice('');
    setFormDiscountPercent('');
    setFormStock('20');
    setFormTags([]);
    setFormVessel('emerald-bottle');
    setFormGallery([]);
    setFormPrimaryIndex(0);
    setCropTarget(null);
    setFormShortDesc('');
    setFormDesc('');
    setFormBenefits('');
    setFormIngredients('');
    setFormUsage('');
    setFormSafety('زنان باردار، شیرده و مبتلایان به بیماری‌های قلبی پیش از مصرف با پزشک مشورت کنند.');
    setFormSeoMeta('');
    setFormKeywords('');
    setFormVariants([]);
    setFormFeatured(false);
    setFormPublished(true);
    setFormError(null);
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setFormName(prod.name);
    setFormSku(prod.sku);
    setFormCategory(prod.category);
    setFormOrigin(prod.origin || '');
    setFormPackCount(prod.packCount || '');
    setFormPrice(String(prod.price));
    setFormComparePrice(prod.compareAtPrice && prod.compareAtPrice > prod.price ? String(prod.compareAtPrice) : '');
    const pct = calcDiscountPercent(prod.price, prod.compareAtPrice);
    setFormDiscountPercent(pct !== null ? String(pct) : '');
    setFormStock(String(prod.stock));
    setFormTags(getProductTags(prod));
    setFormVariants(Array.isArray(prod.variants) ? prod.variants.map((v) => ({ ...v })) : []);
    setFormVessel(prod.vesselTheme);
    {
      const gallery =
        prod.gallery && prod.gallery.length > 0
          ? prod.gallery
          : prod.imageUrl
            ? [prod.imageUrl]
            : [];
      setFormGallery(gallery);
      const primaryIdx = prod.imageUrl
        ? Math.max(0, gallery.findIndex((g) => g === prod.imageUrl))
        : 0;
      setFormPrimaryIndex(primaryIdx >= 0 ? primaryIdx : 0);
    }
    setCropTarget(null);
    setFormShortDesc(prod.shortDescription);
    setFormDesc(prod.description);
    setFormBenefits(prod.benefits.join('\n'));
    setFormIngredients(prod.ingredients.join('، '));
    setFormUsage(prod.usage);
    setFormSafety(prod.safetyNote);
    setFormSeoMeta(prod.seoMeta || '');
    setFormKeywords(Array.isArray(prod.keywords) ? prod.keywords.join('، ') : '');
    setFormFeatured(Boolean(prod.featured));
    setFormPublished(prod.published !== false);
    setFormError(null);
    setProductModalOpen(true);
  };

  const selectedMergeProducts = useMemo(
    () =>
      selectedMergeIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [selectedMergeIds, products]
  );

  const openMergeModal = () => {
    if (selectedMergeProducts.length < 2) {
      onNotify('برای ادغام، حداقل ۲ محصول را با تیک انتخاب کنید.');
      return;
    }
    const sorted = [...selectedMergeProducts].sort((a, b) => a.price - b.price);
    const cleanedBaseName = sorted[0].name
      .replace(/[۰-۹0-9]+\s*(عددی|تایی|کپسول|سافت‌ژل|گرم|میلی)/g, '')
      .replace(/\s*\(\s*([^)]*?)\s+[۰-۹0-9]+\s*\)/g, ' ($1)')
      .replace(/\s+/g, ' ')
      .trim();
    const labels: Record<string, string> = {};
    for (const p of selectedMergeProducts) {
      labels[p.id] = p.packCount?.trim() || p.name;
    }
    setMergeMode('variants');
    setMergePrimaryId(sorted[0].id);
    setMergeName(cleanedBaseName || sorted[0].name);
    setMergeVariantLabels(labels);
    setMergeModalOpen(true);
  };

  const handleConfirmMerge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMergeProducts.length < 2) return;
    setMergeSaving(true);
    try {
      const res = await api.mergeProducts({
        productIds: selectedMergeProducts.map((p) => p.id),
        primaryId: mergePrimaryId || undefined,
        mergedName: mergeName.trim() || undefined,
        mode: mergeMode,
        variantLabels: mergeMode === 'variants' ? mergeVariantLabels : undefined,
      });
      setMergeModalOpen(false);
      setSelectedMergeIds([]);
      await Promise.all([onDataChange(), loadAdminData()]);
      onNotify(
        mergeMode === 'variants'
          ? `«${res.mergedProduct.name}» با ${toPersianDigits(res.mergedProduct.variants?.length || 0)} تنوع قابل انتخاب ادغام شد.`
          : `محصولات انتخابی با بالاترین قیمت در «${res.mergedProduct.name}» ادغام شدند.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ادغام محصولات ناموفق بود.');
    } finally {
      setMergeSaving(false);
    }
  };

  const handleMultiImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingImage(true);
    setFormError(null);
    try {
      const uploaded: string[] = [];
      const notes: string[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        const optimized = await fileToOptimizedDataUrl(file, 'productGallery', {
          watermark: uploadWatermark,
          watermarkText: settings.brandName || 'باربی باش',
          keepPreviewBefore: true,
        });
        const res = await api.uploadImage(optimized.dataUrl);
        uploaded.push(res.url);
        const savedKb = Math.max(0, Math.round((optimized.bytesBefore - optimized.bytesAfter) / 1024));
        notes.push(`${optimized.width}×${optimized.height}` + (savedKb > 0 ? `، −${toPersianDigits(savedKb)}KB` : ''));
        setLastOptimizePreview({
          before: optimized.previewBefore,
          after: optimized.dataUrl,
          meta: `${optimized.width}×${optimized.height} · ${toPersianDigits(Math.round(optimized.bytesAfter / 1024))}KB` +
            (savedKb > 0 ? ` · ذخیره ${toPersianDigits(savedKb)}KB` : ''),
        });
      }
      setFormGallery((prev) => [...prev, ...uploaded]);
      onNotify(`${toPersianDigits(uploaded.length)} تصویر بهینه شد و آپلود شد (${notes.join(' | ')}).`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در آپلود تصویر.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleArticleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setArtUploadingImage(true);
    try {
      const file = files[0];
      const optimized = await fileToOptimizedDataUrl(file, 'articleCover', {
        watermark: uploadWatermark,
        watermarkText: settings.brandName || 'باربی باش',
        keepPreviewBefore: true,
      });
      const res = await api.uploadImage(optimized.dataUrl);
      setArtImageUrl(res.url);
      setLastOptimizePreview({
        before: optimized.previewBefore,
        after: optimized.dataUrl,
        meta: `کاور ${optimized.width}×${optimized.height}`,
      });
      onNotify(
        `کاور مقاله آپلود شد (${toPersianDigits(optimized.width)}×${toPersianDigits(optimized.height)}، WebP بهینه).`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در آپلود تصویر مقاله.');
    } finally {
      setArtUploadingImage(false);
    }
  };

  const resetArticleForm = () => {
    setEditingArticle(null);
    setArtTopic('');
    setArtTitle('');
    setArtCategory('راهنمای خرید');
    setArtReadTime('۳ دقیقه مطالعه');
    setArtExcerpt('');
    setArtContent('');
    setArtSeo('');
    setArtImageUrl('');
  };

  const loadArticleIntoForm = (art: Article) => {
    setEditingArticle(art);
    setArtTitle(art.title);
    setArtCategory(art.category || 'راهنمای خرید');
    setArtReadTime(art.readTime || '۳ دقیقه مطالعه');
    setArtExcerpt(art.excerpt || '');
    setArtContent(Array.isArray(art.content) ? art.content.join('\n\n') : '');
    setArtSeo(art.seoMeta || '');
    setArtImageUrl(art.imageUrl || '');
    setArtTopic('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSaving(true);
    setFormError(null);
    try {
      const parsedKeywords = formKeywords
        .split(/[،,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const payload: Partial<Product> = {
        name: formName.trim(),
        sku: formSku.trim(),
        category: formCategory,
        origin: formOrigin.trim(),
        packCount: formPackCount.trim(),
        price: Number(formPrice),
        compareAtPrice: formComparePrice ? Number(formComparePrice) : 0,
        stock: Number(formStock),
        inStock: Number(formStock) > 0,
        featured: formFeatured,
        published: formPublished,
        tags: formTags,
        tag: formTags[0] || '',
        keywords: parsedKeywords,
        vesselTheme: formVessel,
        imageUrl: formGallery[formPrimaryIndex] || formGallery[0] || '',
        gallery: formGallery,
        shortDescription: formShortDesc.trim(),
        description: formDesc.trim(),
        benefits: formBenefits.split('\n').map((s) => s.trim()).filter(Boolean),
        ingredients: formIngredients.split(/[،,]/).map((s) => s.trim()).filter(Boolean),
        usage: formUsage.trim(),
        safetyNote: formSafety.trim(),
        seoMeta: formSeoMeta.trim(),
        variants: formVariants
          .filter((v) => v.label.trim().length > 0 && Number.isFinite(Number(v.price)) && Number(v.price) >= 0)
          .map((v) => ({
            id: v.id,
            label: v.label.trim(),
            price: Math.round(Number(v.price)),
            compareAtPrice:
              v.compareAtPrice && Number(v.compareAtPrice) > Number(v.price)
                ? Math.round(Number(v.compareAtPrice))
                : undefined,
          })),
      };
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, payload);
        onNotify('محصول به‌روزرسانی شد.');
      } else {
        await api.createProduct(payload);
        onNotify('محصول جدید اضافه شد.');
      }
      setProductModalOpen(false);
      await Promise.all([onDataChange(), loadAdminData()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ذخیره محصول ناموفق بود.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await api.restoreBackup(parsed);
      await Promise.all([onDataChange(), loadAdminData()]);
      onNotify('فایل پشتیبان با موفقیت بازیابی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'فایل بکاپ معتبر نیست.');
    }
  };


  const totalRevenue = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
  const pendingOrders = orders.filter((o) => o.status === 'pending').length;
  const pendingReviews = reviews.filter((r) => !r.approved).length;

  const skuPriceReports = useMemo(() => analyzeCatalog(products), [products]);
  const catalogGapSuggestions = useMemo(() => suggestCatalogGaps(products), [products]);
  const pricePositionSummary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of skuPriceReports) counts[r.position] = (counts[r.position] || 0) + 1;
    return counts;
  }, [skuPriceReports]);

  const imageAuditList = useMemo(() => {
    return products
      .map((p) => ({ product: p, assessment: assessProductImage(p) }))
      .filter((x) => x.assessment.level !== 'ok')
      .sort((a, b) => (a.assessment.level === 'bad' ? 0 : 1) - (b.assessment.level === 'bad' ? 0 : 1));
  }, [products]);

  const activeAlerts = alerts.filter((a) => !a.notified).length;


  useEffect(() => {
    try {
      saveWatchlist(competitorWatchIds);
    } catch {
      /* ignore */
    }
  }, [competitorWatchIds]);

  const reloadSourceLists = () => {
    setPendingSources(loadPendingSources());
    setApprovedSources(loadApprovedSources());
    setRejectedSources(loadRejectedSources());
    setCompetitorWatchIds(loadWatchlist());
    setSourceListsTick((t) => t + 1);
  };

  useEffect(() => {
    // seed auto-discovery on first visit; load persisted lists
    const names = products.map((p) => p.name);
    ensureDiscoverySeeded(names);
    reloadSourceLists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  if (!authChecked) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-berry)]" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto px-5 py-20">
        <div className="p-8 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-[var(--color-ink)]">ورود به پنل مدیریت باربی باش</h1>
            <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
              مدیریت محصولات، تخفیف سراسری، سفارش‌ها، کدهای تخفیف، آمار فروش و بکاپ بدون Firebase.
            </p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              required
              type="password"
              dir="ltr"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="رمز عبور مدیریت"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-left"
            />
            {loginError && <p className="text-xs text-[var(--color-danger)]">{loginError}</p>}
            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 rounded-lg bg-[var(--color-berry)] text-white text-sm font-semibold cursor-pointer"
            >
              {loginLoading ? 'در حال بررسی...' : 'ورود به پنل'}
            </button>
          </form>
          <p className="text-xs text-[var(--color-ink-subtle)] pt-3 border-t border-[var(--color-line)]">
            دسترسی فقط مخصوص مدیر فروشگاه است. پس از ورود، از بخش تنظیمات و بکاپ می‌توانید رمز را تغییر دهید.
          </p>
          <button type="button" onClick={onExit} className="text-xs text-[var(--color-ink-muted)] cursor-pointer">
            بازگشت به فروشگاه
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Slim header — خروج/فروشگاه از منوی سراسری بالای سایت */}
      <div className="border-b border-[var(--color-line)] pb-4 mb-5 no-print">
        <h1 className="text-lg sm:text-xl font-bold text-[var(--color-ink)] tracking-tight">پنل مدیریت</h1>
        <p className="text-[11px] text-[var(--color-ink-subtle)] mt-0.5">
          {settings.brandName || 'باربی باش'} — برای خروج یا بازگشت به فروشگاه از منوی بالای صفحه استفاده کنید
        </p>
      </div>

      {health?.storageMode === 'memory' && (
        <div className="mb-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
          KV متصل نیست؛ تغییرات موقتی‌اند. Namespace با نام <span className="font-mono font-semibold">BARBIBASH_KV</span> را به Worker وصل کنید.
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-5 lg:gap-6">
        {/* Sidebar */}
        <aside className="lg:w-52 shrink-0 no-print">
          <nav className="lg:sticky lg:top-4 space-y-4">
            <div>
              <p className="text-[10px] font-semibold text-[var(--color-ink-subtle)] px-2 mb-1.5 uppercase tracking-wide">روزمره</p>
              <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                {(
                  [
                    { id: 'dashboard' as const, label: 'داشبورد', badge: undefined as string | undefined },
                    { id: 'products' as const, label: 'محصولات', badge: toPersianDigits(products.length) },
                    { id: 'orders' as const, label: 'سفارش‌ها', badge: pendingOrders ? toPersianDigits(pendingOrders) : undefined },
                    { id: 'engagement' as const, label: 'تعامل', badge: pendingReviews ? toPersianDigits(pendingReviews) : undefined },
                    { id: 'referral' as const, label: 'باشگاه مشتریان', badge: undefined as string | undefined },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      tab === item.id
                        ? 'bg-[var(--color-berry)] text-white shadow-sm'
                        : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.badge != null && (
                      <span
                        className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${
                          tab === item.id ? 'bg-white/20' : 'bg-[var(--color-line)] dark:bg-[var(--color-line)] text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-[var(--color-ink-subtle)] px-2 mb-1.5 uppercase tracking-wide">استودیو</p>
              <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                {(
                  [
                    { id: 'competitors' as const, label: 'رصد رقبا', badge: pendingSources.length ? toPersianDigits(pendingSources.length) : undefined },
                    { id: 'analytics' as const, label: 'بازار و آمار', badge: undefined as string | undefined },
                    { id: 'articles' as const, label: 'مجله و سئو', badge: undefined as string | undefined },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      tab === item.id
                        ? 'bg-[var(--color-ink)] dark:bg-[var(--color-surface-muted)] text-white dark:text-[var(--color-ink)] shadow-sm'
                        : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] dark:hover:bg-[var(--color-surface-muted)]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.badge != null && (
                      <span className="text-[10px] tabular-nums px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-[var(--color-ink-subtle)] px-2 mb-1.5 uppercase tracking-wide">سیستم</p>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className={`w-full text-right px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === 'settings'
                    ? 'bg-[var(--color-ink)] dark:bg-[var(--color-surface-muted)] text-white dark:text-[var(--color-ink)]'
                    : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] dark:hover:bg-[var(--color-surface-muted)]'
                }`}
              >
                تنظیمات و بکاپ
              </button>
            </div>
          </nav>
        </aside>

        {/* Main */}
        <main className="flex-1 min-w-0 space-y-5">

      {/* DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-sm font-bold text-[var(--color-ink)]">خلاصه وضعیت</h2>
            <p className="text-[11px] text-[var(--color-ink-subtle)] mt-0.5">اقدامات مهم و وضعیت فروشگاه در یک نگاه</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'محصولات', value: toPersianDigits(products.length), go: 'products' as const },
              { label: 'سفارش در انتظار', value: toPersianDigits(pendingOrders), go: 'orders' as const, alert: pendingOrders > 0 },
              { label: 'فروش ثبت‌شده', value: formatToman(totalRevenue), go: 'orders' as const },
              { label: 'نظرات در انتظار', value: toPersianDigits(pendingReviews), go: 'engagement' as const, alert: pendingReviews > 0 },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setTab(item.go)}
                className={`text-right p-4 rounded-xl border cursor-pointer transition-colors hover:border-[var(--color-berry)]/50 ${
                  item.alert
                    ? 'bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] border-[var(--color-berry-soft)]'
                    : 'bg-[var(--color-surface)] border-[var(--color-line)]'
                }`}
              >
                <p className="text-[10px] text-[var(--color-ink-subtle)]">{item.label}</p>
                <p className={`text-lg font-bold tabular-nums mt-1 ${item.alert ? 'text-[var(--color-danger)]' : 'text-[var(--color-ink)]'}`}>
                  {item.value}
                </p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] space-y-3">
              <p className="text-xs font-bold">اقدام بعدی</p>
              <div className="space-y-2">
                {pendingOrders > 0 && (
                  <button type="button" onClick={() => setTab('orders')} className="w-full text-right text-[11px] px-3 py-2 rounded-lg bg-[var(--color-surface-muted)] text-[var(--color-berry)] font-semibold cursor-pointer">
                    بررسی {toPersianDigits(pendingOrders)} سفارش در انتظار
                  </button>
                )}
                {pendingReviews > 0 && (
                  <button type="button" onClick={() => setTab('engagement')} className="w-full text-right text-[11px] px-3 py-2 rounded-lg border border-[var(--color-line)] cursor-pointer">
                    تأیید {toPersianDigits(pendingReviews)} نظر در انتظار
                  </button>
                )}
                {pendingSources.length > 0 && (
                  <button type="button" onClick={() => setTab('competitors')} className="w-full text-right text-[11px] px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 cursor-pointer">
                    تصمیم‌گیری برای {toPersianDigits(pendingSources.length)} رقیب در صف بررسی
                  </button>
                )}
                {activeAlerts > 0 && (
                  <button type="button" onClick={() => setTab('engagement')} className="w-full text-right text-[11px] px-3 py-2 rounded-lg border border-[var(--color-line)] cursor-pointer">
                    {toPersianDigits(activeAlerts)} درخواست موجودی
                  </button>
                )}
                {pendingOrders === 0 && pendingReviews === 0 && pendingSources.length === 0 && activeAlerts === 0 && (
                  <p className="text-[11px] text-[var(--color-ink-subtle)]">مورد فوری نیست. می‌توانید محصولات یا رصد رقبا را مرور کنید.</p>
                )}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] space-y-3">
              <p className="text-xs font-bold">دسترسی سریع</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => { setTab('products'); openNewProductModal(); }} className="px-3 py-2 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-semibold cursor-pointer">
                  محصول جدید
                </button>
                <button type="button" onClick={() => setTab('competitors')} className="px-3 py-2 rounded-lg border border-[var(--color-line)] text-[11px] font-semibold cursor-pointer">
                  رصد رقبا
                </button>
                <button type="button" onClick={() => setTab('analytics')} className="px-3 py-2 rounded-lg border border-[var(--color-line)] text-[11px] font-semibold cursor-pointer">
                  گزارش بازار
                </button>
                <button type="button" onClick={() => setTab('settings')} className="px-3 py-2 rounded-lg border border-[var(--color-line)] text-[11px] font-semibold cursor-pointer">
                  بکاپ
                </button>
              </div>
              {health && (
                <p className="text-[10px] text-[var(--color-ink-subtle)] pt-1">
                  ذخیره: {health.storageMode === 'kv' ? 'Cloudflare KV' : health.storageMode || '—'}
                  {' · '}
                  مقالات {toPersianDigits(health.articlesCount ?? articles.length)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

        {tab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <p className="text-xs text-[var(--color-ink-subtle)]">
              {toPersianDigits(products.length)} محصول · مدیریت قیمت، موجودی و انتشار
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setToolsOpen((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-[var(--color-line)] text-[11px] font-semibold cursor-pointer"
              >
                {toolsOpen ? 'بستن ابزارها' : 'ابزارهای پیشرفته'}
              </button>
              <button
                type="button"
                onClick={() =>
                  void downloadAuthedFile('/api/admin/export/products.csv', 'barbibash-products.csv').catch(
                    (err) => onNotify(err instanceof Error ? err.message : 'دانلود ناموفق')
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-[var(--color-line)] text-[11px] font-medium cursor-pointer"
              >
                CSV
              </button>
              <button
                type="button"
                onClick={openNewProductModal}
                className="px-3 py-1.5 rounded-lg bg-[var(--color-berry)] text-white text-[11px] font-semibold cursor-pointer"
              >
                محصول جدید
              </button>
            </div>
          </div>
          <div className={toolsOpen ? 'block space-y-3' : 'hidden'}>

          
        <div className="mb-4 p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)] space-y-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[var(--color-ink)]">استاندارد تصویر و بهینه‌سازی</p>
              <p className="text-[11px] text-[var(--color-ink-muted)] mt-0.5">
                آپلودها به‌صورت خودکار WebP و کوچک می‌شوند. ابعاد توصیه‌شده: محصول {toPersianDigits(IMAGE_SPECS.productMain.maxWidth)}×{toPersianDigits(IMAGE_SPECS.productMain.maxHeight)}
                ، کاور مقاله {toPersianDigits(IMAGE_SPECS.articleCover.maxWidth)}×{toPersianDigits(IMAGE_SPECS.articleCover.maxHeight)} (۱۶:۹).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={uploadWatermark}
                  onChange={(e) => setUploadWatermark(e.target.checked)}
                  className="accent-[var(--color-berry)]"
                />
                واترمارک سبک هنگام آپلود
              </label>
              <button
                type="button"
                onClick={() => setShowImageAudit((v) => !v)}
                className="px-3 py-2 rounded-lg text-xs font-semibold border border-[var(--color-line)] cursor-pointer hover:border-[var(--color-berry)]"
              >
                {showImageAudit ? 'بستن گزارش تصاویر' : `گزارش تصاویر ناقص (${toPersianDigits(imageAuditList.length)})`}
              </button>
              <button
                type="button"
                disabled={bulkCopyLoading}
                onClick={async () => {
                  setBulkCopyLoading(true);
                  try {
                    const res = await api.generateBulkProductCopy('missing');
                    await onDataChange();
                    onNotify(`${toPersianDigits(res.updatedCount)} محصول با متن/سئوی AI به‌روز شد.`);
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا در تولید گروهی متن');
                  } finally {
                    setBulkCopyLoading(false);
                  }
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--color-berry)] text-white disabled:opacity-60 cursor-pointer inline-flex items-center gap-1"
              >
                {bulkCopyLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                تکمیل متن محصولات ناقص (AI)
              </button>
            </div>
          </div>
          {lastOptimizePreview && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <p className="text-[10px] text-[var(--color-ink-subtle)]">قبل از بهینه‌سازی</p>
                {lastOptimizePreview.before ? (
                  <img src={lastOptimizePreview.before} alt="قبل" className="w-full h-28 object-contain rounded-lg border border-[var(--color-line)] bg-white" />
                ) : (
                  <div className="h-28 rounded-lg border border-dashed border-[var(--color-line)] flex items-center justify-center text-[10px] text-[var(--color-ink-subtle)]">—</div>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-[10px] text-[var(--color-ink-subtle)]">بعد (WebP) · {lastOptimizePreview.meta}</p>
                <img src={lastOptimizePreview.after} alt="بعد" className="w-full h-28 object-contain rounded-lg border border-[var(--color-line)] bg-white" />
              </div>
            </div>
          )}
          {showImageAudit && (
            <div className="max-h-56 overflow-y-auto space-y-1.5 text-xs">
              {imageAuditList.length === 0 ? (
                <p className="text-[var(--color-ink-muted)]">همه محصولات تصویر قابل قبول دارند.</p>
              ) : (
                imageAuditList.map(({ product: p, assessment }) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--color-canvas)] border border-[var(--color-line)]">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{p.name}</p>
                      <p className={assessment.level === 'bad' ? 'text-[var(--color-danger)]' : 'text-amber-700 dark:text-amber-300'}>
                        {assessment.reasons.join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditProductModal(p)}
                      className="shrink-0 px-2 py-1 rounded bg-[var(--color-berry)] text-white text-[11px] cursor-pointer"
                    >
                      اصلاح
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
{/* Quick Global & Bulk Pricing Toolbar */}
          <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[var(--color-ink-muted)]">تخفیف سراسری (٪):</span>
              <input
                type="number"
                min={0}
                max={80}
                value={globalDiscountDraft}
                onChange={(e) => setGlobalDiscountDraft(e.target.value)}
                className="w-16 px-2 py-1 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] tabular-nums text-center"
              />
              <button
                type="button"
                disabled={globalDiscountLoading}
                onClick={async () => {
                  const pct = Math.max(0, Math.min(80, Math.round(Number(globalDiscountDraft) || 0)));
                  setGlobalDiscountLoading(true);
                  try {
                    const res = await api.applyGlobalDiscount(pct);
                    setGlobalDiscountDraft(String(res.globalDiscount));
                    await Promise.all([onDataChange(), loadAdminData()]);
                    onNotify(
                      pct > 0
                        ? `تخفیف سراسری ${toPersianDigits(res.globalDiscount)}٪ اعمال و عنوان نوار اعلان به‌روزرسانی شد.`
                        : 'تخفیف سراسری حذف شد و عنوان نوار اعلان به‌روزرسانی شد.'
                    );
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا در اعمال تخفیف سراسری.');
                  } finally {
                    setGlobalDiscountLoading(false);
                  }
                }}
                className="px-3 py-1 rounded bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] disabled:opacity-60 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {globalDiscountLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>اعمال</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[var(--color-ink-muted)] dark:text-[var(--color-line)]">تغییر گروهی قیمت:</span>
              <select
                value={bulkCat}
                onChange={(e) => setBulkCat(e.target.value)}
                aria-label="دسته هدف تغییر گروهی قیمت"
                className="px-2 py-1 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
              >
                <option value="all">همه دسته‌ها</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.shortLabel}</option>
                ))}
              </select>
              <select
                value={bulkDirection}
                onChange={(e) => setBulkDirection(e.target.value as 'increase' | 'decrease')}
                aria-label="جهت تغییر قیمت"
                className={`px-2 py-1 rounded border font-semibold ${
                  bulkDirection === 'increase'
                    ? 'border-[var(--color-berry)] text-[var(--color-berry)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] dark:text-[var(--color-berry)]'
                    : 'border-[var(--color-berry)] text-[var(--color-berry)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] dark:text-[var(--color-berry-soft)]'
                }`}
              >
                <option value="increase">افزایش (+)</option>
                <option value="decrease">کاهش (-)</option>
              </select>
              <input
                type="number"
                min={1}
                max={bulkDirection === 'decrease' ? 60 : 100}
                value={bulkPercent}
                onChange={(e) => setBulkPercent(e.target.value)}
                aria-label="درصد تغییر گروهی قیمت"
                className="w-16 px-2 py-1 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] tabular-nums text-center"
              />
              <span>٪</span>
              <button
                type="button"
                onClick={async () => {
                  const absPct = Math.abs(Number(bulkPercent) || 0);
                  if (absPct <= 0) {
                    onNotify('درصد تغییر قیمت باید بیشتر از صفر باشد.');
                    return;
                  }
                  const signedDelta = bulkDirection === 'decrease' ? -Math.min(60, absPct) : Math.min(100, absPct);
                  try {
                    const res = await api.bulkAdjustPrice(bulkCat, signedDelta);
                    await Promise.all([onDataChange(), loadAdminData()]);
                    onNotify(
                      `قیمت ${toPersianDigits(res.updatedCount)} محصول ${toPersianDigits(Math.abs(signedDelta))}٪ ${
                        bulkDirection === 'decrease' ? 'کاهش' : 'افزایش'
                      } یافت.`
                    );
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا در تغییر گروهی.');
                  }
                }}
                className="px-3 py-1 rounded border border-[var(--color-berry)] text-[var(--color-berry)] hover:bg-[var(--color-berry)] hover:text-white font-semibold transition-colors cursor-pointer"
              >
                {bulkDirection === 'decrease' ? 'اعمال کاهش' : 'اعمال افزایش'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={mergingDupes}
                onClick={async () => {
                  setMergingDupes(true);
                  try {
                    const res = await api.mergeDuplicates();
                    await Promise.all([onDataChange(), loadAdminData()]);
                    onNotify(
                      res.mergedCount > 0
                        ? `${toPersianDigits(res.mergedCount)} محصول تکراری با بالاترین قیمت ادغام شد.`
                        : 'محصول تکراری یافت نشد؛ فهرست محصولات یکتاست.'
                    );
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا در ادغام محصولات تکراری.');
                  } finally {
                    setMergingDupes(false);
                  }
                }}
                className="px-3 py-1.5 rounded border border-[var(--color-ink-subtle)] dark:border-[var(--color-line)] hover:border-[var(--color-berry)] text-[var(--color-ink)] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {mergingDupes ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitMerge className="w-3.5 h-3.5 text-[var(--color-berry)]" />}
                <span>ادغام تکراری‌ها</span>
              </button>
              <button
                type="button"
                disabled={bulkKwLoading}
                onClick={async () => {
                  setBulkKwLoading(true);
                  try {
                    const res = await api.generateBulkKeywords('all');
                    await Promise.all([onDataChange(), loadAdminData()]);
                    onNotify(
                      res.updatedCount > 0
                        ? `کلمات کلیدی سئو برای ${toPersianDigits(res.updatedCount)} محصول با موفقیت تولید شد.`
                        : 'همه محصولات دارای کلمه کلیدی به‌روز هستند.'
                    );
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا در تولید هوشمند کلمات کلیدی.');
                  } finally {
                    setBulkKwLoading(false);
                  }
                }}
                className="px-3 py-1.5 rounded bg-[var(--color-surface-muted)] hover:bg-[var(--color-berry)] text-[var(--color-surface-muted)] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer transition-colors"
              >
                {bulkKwLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[var(--color-champagne)]" />}
                <span>{bulkKwLoading ? 'در حال تولید...' : 'تولید کلیدواژه همه'}</span>
              </button>
            </div>
          </div>

          </div>{/* end advanced tools */}

          {/* Admin Products Filter & Search Bar */}
          <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="w-3.5 h-3.5 text-[var(--color-ink-subtle)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  placeholder="جستجوی نام، کد SKU، کشور یا کلیدواژه..."
                  className="w-full pr-8 pl-7 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-berry)]"
                />
                {adminSearch && (
                  <button
                    type="button"
                    onClick={() => setAdminSearch('')}
                    aria-label="پاک کردن جستجو"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-subtle)] hover:text-[var(--color-berry)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={adminFilterCat}
                onChange={(e) => setAdminFilterCat(e.target.value as 'all' | CategoryId)}
                aria-label="فیلتر دسته‌بندی"
                className="px-2.5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
              >
                <option value="all">همه دسته‌ها</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.shortLabel}</option>
                ))}
              </select>

              <select
                value={adminFilterTag}
                onChange={(e) => setAdminFilterTag(e.target.value)}
                aria-label="فیلتر برچسب"
                className="px-2.5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
              >
                <option value="all">همه برچسب‌ها</option>
                <option value="__discounted__">دارای تخفیف ویژه</option>
                {PRODUCT_TAGS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
                <option value="__none__">بدون برچسب</option>
              </select>

              <select
                value={adminFilterStock}
                onChange={(e) => setAdminFilterStock(e.target.value as typeof adminFilterStock)}
                aria-label="فیلتر موجودی"
                className="px-2.5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
              >
                <option value="all">همه موجودی‌ها</option>
                <option value="in">موجود</option>
                <option value="low">کم‌موجود (۵ عدد یا کمتر)</option>
                <option value="out">ناموجود</option>
              </select>

              <select
                value={adminFilterPublished}
                onChange={(e) => setAdminFilterPublished(e.target.value as typeof adminFilterPublished)}
                aria-label="فیلتر وضعیت انتشار"
                className="px-2.5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
              >
                <option value="all">همه وضعیت‌ها</option>
                <option value="published">منتشرشده</option>
                <option value="draft">پیش‌نویس</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--color-berry-soft)] dark:border-[var(--color-line)]">
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--color-ink-muted)] dark:text-[var(--color-line)]">
                <span className="tabular-nums font-medium">
                  نمایش {toPersianDigits(filteredAdminProducts.length)} از {toPersianDigits(products.length)} محصول
                </span>
                <div className="flex items-center gap-1.5">
                  <span>مرتب‌سازی:</span>
                  <select
                    value={adminSort}
                    onChange={(e) => setAdminSort(e.target.value as typeof adminSort)}
                    className="px-2 py-1 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] text-[var(--color-ink)]"
                  >
                    <option value="default">پیش‌فرض</option>
                    <option value="price-asc">ارزان‌ترین</option>
                    <option value="price-desc">گران‌ترین</option>
                    <option value="discount-desc">بیشترین تخفیف</option>
                    <option value="stock-asc">کمترین موجودی</option>
                  </select>
                </div>
              </div>
              {hasActiveAdminFilters && (
                <button
                  type="button"
                  onClick={resetAdminFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-berry)] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>پاک کردن فیلترها</span>
                </button>
              )}
            </div>
          </div>

          {/* Inline Manual Merge Action Bar (shown when 1+ rows checked) */}
          {selectedMergeIds.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] border border-[var(--color-champagne)] dark:border-[var(--color-line-strong)] flex flex-wrap items-center justify-between gap-3 text-xs animate-fade-in">
              <div className="flex flex-wrap items-center gap-2 text-[var(--color-ink)]">
                <GitMerge className="w-4 h-4 text-[var(--color-berry)]" />
                <span className="font-bold tabular-nums">
                  {toPersianDigits(selectedMergeIds.length)} محصول انتخاب شده
                </span>
                <span className="text-[var(--color-ink-muted)] dark:text-[var(--color-line)]">
                  {selectedMergeIds.length < 2
                    ? '(حداقل ۱ محصول دیگر را برای ادغام انتخاب کنید)'
                    : '— آماده ادغام به‌صورت تنوع‌های یک محصول (مثل ۳۰ و ۶۰ عددی)'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMergeIds([])}
                  className="px-3 py-1.5 rounded-lg border border-[var(--color-line-strong)] dark:border-[var(--color-line-strong)] bg-[var(--color-surface)] text-[var(--color-ink-muted)] dark:text-[var(--color-line)] font-medium cursor-pointer"
                >
                  لغو انتخاب
                </button>
                <button
                  type="button"
                  disabled={selectedMergeIds.length < 2}
                  onClick={openMergeModal}
                  className="px-4 py-1.5 rounded-lg bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <GitMerge className="w-3.5 h-3.5" />
                  <span>ادغام محصولات انتخابی</span>
                </button>
              </div>
            </div>
          )}

          <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-line)] overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[1080px]">
              <thead>
                <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-elevated)] text-xs font-semibold text-[var(--color-ink-muted)] dark:text-[var(--color-line)]">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="انتخاب همه محصولات فیلترشده"
                      checked={
                        filteredAdminProducts.length > 0 &&
                        filteredAdminProducts.every((p) => selectedMergeIds.includes(p.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedMergeIds(filteredAdminProducts.map((p) => p.id));
                        } else {
                          setSelectedMergeIds([]);
                        }
                      }}
                      className="w-4 h-4 accent-[var(--color-berry)] rounded cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4">محصول</th>
                  <th className="py-3 px-4">برچسب‌ها (تیک بزنید)</th>
                  <th className="py-3 px-4">قیمت / تخفیف ویژه</th>
                  <th className="py-3 px-4">موجودی</th>
                  <th className="py-3 px-4">نمایش</th>
                  <th className="py-3 px-4 text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)] text-xs">
                {filteredAdminProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[var(--color-ink-muted)] dark:text-[var(--color-line)] space-y-2">
                      <p className="font-medium">محصولی با فیلترهای انتخابی پیدا نشد.</p>
                      <button
                        type="button"
                        onClick={resetAdminFilters}
                        className="text-xs font-semibold text-[var(--color-berry)] hover:underline cursor-pointer"
                      >
                        نمایش همه محصولات
                      </button>
                    </td>
                  </tr>
                ) : filteredAdminProducts.map((prod) => {
                  const isInline = editingPriceId === prod.id;
                  const currentTags = getProductTags(prod);
                  const isUpdatingTag = updatingTagsId === prod.id;
                  const prodDiscount = calcDiscountPercent(prod.price, prod.compareAtPrice);
                  const isSelectedMerge = selectedMergeIds.includes(prod.id);
                  return (
                    <tr
                      key={prod.id}
                      className={`transition-colors ${
                        isSelectedMerge
                          ? 'bg-[var(--color-surface-muted)]/70 dark:bg-[var(--color-surface-muted)]'
                          : 'hover:bg-[var(--color-canvas)] dark:hover:bg-[var(--color-surface-muted)]'
                      }`}
                    >
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`انتخاب ${prod.name} برای ادغام`}
                          checked={isSelectedMerge}
                          onChange={() =>
                            setSelectedMergeIds((prev) =>
                              prev.includes(prod.id)
                                ? prev.filter((id) => id !== prod.id)
                                : [...prev, prod.id]
                            )
                          }
                          className="w-4 h-4 accent-[var(--color-berry)] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border border-[var(--color-line)] shrink-0 bg-white dark:bg-[var(--color-surface-muted)]">
                            <StudioVessel theme={prod.vesselTheme} imageUrl={prod.imageUrl} alt={prod.name} sku={prod.sku} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[var(--color-ink)]">
                              {prod.name}
                              {Array.isArray(prod.variants) && prod.variants.length > 0 && (
                                <span className="mr-2 text-[11px] font-semibold text-[var(--color-berry)]">
                                  ({toPersianDigits(prod.variants.length)} تنوع)
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[var(--color-ink-subtle)]">
                              {prod.sku} {prod.origin ? `· ${prod.origin}` : ''} {prod.gallery ? `· ${toPersianDigits(prod.gallery.length)} تصویر` : ''}
                              <button type="button" onClick={() => setCardPreviewProduct(prod)} className="text-[10px] text-[var(--color-berry)] hover:underline cursor-pointer mt-0.5">پیش‌نمایش کارت</button>
                              {Array.isArray(prod.keywords) && prod.keywords.length > 0
                                ? ` · ${toPersianDigits(prod.keywords.length)} کلیدواژه`
                                : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5 min-w-[230px] ${isUpdatingTag ? 'opacity-60 pointer-events-none' : ''}`}>
                          {PRODUCT_TAGS.map((tagName) => {
                            const checked = currentTags.includes(tagName);
                            return (
                              <label
                                key={tagName}
                                className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer select-none whitespace-nowrap"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={async () => {
                                    const nextTags = checked
                                      ? currentTags.filter((t) => t !== tagName)
                                      : [...currentTags, tagName];
                                    setUpdatingTagsId(prod.id);
                                    try {
                                      await api.updateProduct(prod.id, {
                                        tags: nextTags,
                                        tag: nextTags[0] || '',
                                      });
                                      await onDataChange();
                                      onNotify(
                                        checked
                                          ? `برچسب «${tagName}» از ${prod.name} برداشته شد.`
                                          : `برچسب «${tagName}» روی ${prod.name} فعال شد.`
                                      );
                                    } catch (err) {
                                      onNotify(err instanceof Error ? err.message : 'به‌روزرسانی برچسب ناموفق بود.');
                                    } finally {
                                      setUpdatingTagsId(null);
                                    }
                                  }}
                                  className="w-3.5 h-3.5 accent-[var(--color-berry)] rounded cursor-pointer"
                                />
                                <span className={checked ? 'font-semibold text-[var(--color-berry)]' : 'text-[var(--color-ink-muted)] dark:text-[var(--color-line)]'}>
                                  {tagName}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {isInline ? (
                          <div className="space-y-1.5 min-w-[130px]">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                value={priceDraft}
                                onChange={(e) => {
                                  setPriceDraft(e.target.value);
                                  const base = Number(compareDraft) || 0;
                                  const next = Number(e.target.value) || 0;
                                  if (base > next && next > 0) {
                                    setDiscountDraft(String(Math.round(((base - next) / base) * 100)));
                                  } else {
                                    setDiscountDraft('');
                                  }
                                }}
                                aria-label="قیمت فروش"
                                placeholder="قیمت"
                                className="w-24 px-2 py-1 rounded border border-[var(--color-berry)] tabular-nums bg-white dark:bg-[var(--color-surface-muted)]"
                              />
                              <span className="text-[10px] text-[var(--color-ink-subtle)]">ت</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={90}
                                value={discountDraft}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setDiscountDraft(raw);
                                  const pct = Math.max(0, Math.min(90, Number(raw) || 0));
                                  const base = Number(compareDraft) > 0 ? Number(compareDraft) : Number(priceDraft) || 0;
                                  if (pct === 0) {
                                    if (base > 0) setPriceDraft(String(Math.round(base)));
                                    setCompareDraft('');
                                  } else if (base > 0) {
                                    setCompareDraft(String(Math.round(base)));
                                    setPriceDraft(String(Math.round(base * (1 - pct / 100))));
                                  }
                                }}
                                aria-label="درصد تخفیف ویژه"
                                placeholder="تخفیف ٪"
                                className="w-16 px-2 py-1 rounded border border-[var(--color-line-strong)] dark:border-[var(--color-line-strong)] tabular-nums bg-white dark:bg-[var(--color-surface-muted)]"
                              />
                              <span className="text-[10px] text-[var(--color-berry)] font-semibold">٪ تخفیف</span>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPriceId(prod.id);
                              setPriceDraft(String(prod.price));
                              setCompareDraft(prod.compareAtPrice && prod.compareAtPrice > prod.price ? String(prod.compareAtPrice) : '');
                              setDiscountDraft(prodDiscount !== null ? String(prodDiscount) : '');
                              setStockDraft(String(prod.stock));
                            }}
                            className="text-right space-y-0.5 hover:text-[var(--color-berry)] cursor-pointer"
                            title="برای ویرایش سریع قیمت و درصد تخفیف ویژه کلیک کنید"
                          >
                            <p className="font-semibold tabular-nums">{formatToman(prod.price)}</p>
                            {prodDiscount !== null ? (
                              <p className="text-[10px] font-semibold text-[var(--color-berry)] dark:text-[var(--color-berry)] tabular-nums">
                                {toPersianDigits(prodDiscount)}٪ تخفیف ویژه
                                <span className="text-[var(--color-ink-subtle)] line-through mr-1 font-normal">
                                  {formatToman(prod.compareAtPrice || 0)}
                                </span>
                              </p>
                            ) : (
                              <p className="text-[10px] text-[var(--color-ink-subtle)]">+ ثبت تخفیف ویژه</p>
                            )}
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isInline ? (
                          <input
                            type="number"
                            value={stockDraft}
                            onChange={(e) => setStockDraft(e.target.value)}
                            className="w-16 px-2 py-1 rounded border border-[var(--color-berry)] tabular-nums bg-white dark:bg-[var(--color-surface-muted)]"
                          />
                        ) : (
                          <span className={`tabular-nums ${prod.stock <= 5 ? 'text-[var(--color-berry)] font-semibold' : ''}`}>
                            {toPersianDigits(prod.stock)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.updateProduct(prod.id, { published: prod.published === false });
                              await onDataChange();
                              onNotify('وضعیت انتشار تغییر کرد.');
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'تغییر وضعیت انتشار ناموفق بود.');
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs cursor-pointer"
                        >
                          {prod.published === false ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5 text-[var(--color-ink-subtle)]" />
                              <span className="text-[var(--color-ink-subtle)]">پیش‌نویس</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5 text-[var(--color-berry)]" />
                              <span className="text-[var(--color-berry)]">منتشرشده</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-left">
                        <div className="inline-flex items-center gap-1.5">
                          {isInline ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextPrice = Math.max(0, Math.round(Number(priceDraft) || 0));
                                  const nextCompare = Math.round(Number(compareDraft) || 0);
                                  const nextTags =
                                    nextCompare > nextPrice
                                      ? Array.from(new Set([...currentTags, 'تخفیف ویژه']))
                                      : currentTags.filter((t) => t !== 'تخفیف ویژه');
                                  try {
                                    await api.updateProduct(prod.id, {
                                      price: nextPrice,
                                      compareAtPrice: nextCompare > nextPrice ? nextCompare : 0,
                                      stock: Number(stockDraft),
                                      tags: nextTags,
                                      tag: nextTags[0] || '',
                                    });
                                    setEditingPriceId(null);
                                    await Promise.all([onDataChange(), loadAdminData()]);
                                    onNotify('قیمت، تخفیف ویژه و موجودی ذخیره شد.');
                                  } catch (err) {
                                    onNotify(err instanceof Error ? err.message : 'ذخیره قیمت و موجودی ناموفق بود.');
                                  }
                                }}
                                className="px-2.5 py-1 rounded bg-[var(--color-berry)] text-white cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => setEditingPriceId(null)} className="px-2 py-1 border rounded cursor-pointer">
                                لغو
                              </button>
                            </>
                          ) : confirmDeleteId === prod.id ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await api.deleteProduct(prod.id);
                                    setConfirmDeleteId(null);
                                    await onDataChange();
                                    onNotify('حذف شد.');
                                  } catch (err) {
                                    onNotify(err instanceof Error ? err.message : 'حذف محصول ناموفق بود.');
                                  }
                                }}
                                className="px-2 py-1 rounded bg-[var(--color-danger)] text-white cursor-pointer"
                              >
                                حذف
                              </button>
                              <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-1 border rounded cursor-pointer">
                                انصراف
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                title="کپی سریع محصول"
                                onClick={async () => {
                                  try {
                                    await api.duplicateProduct(prod.id);
                                    await onDataChange();
                                    onNotify('نسخه کپی به‌صورت پیش‌نویس ایجاد شد.');
                                  } catch (err) {
                                    onNotify(err instanceof Error ? err.message : 'کپی محصول ناموفق بود.');
                                  }
                                }}
                                className="p-1.5 rounded border border-[var(--color-line)] cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditProductModal(prod)}
                                className="p-1.5 rounded border border-[var(--color-line)] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(prod.id)}
                                className="p-1.5 rounded border border-[var(--color-line)] text-[var(--color-danger)] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ORDERS */}

      {tab === 'orders' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'همه' },
                  { id: 'pending', label: 'در انتظار' },
                  { id: 'confirmed', label: 'منتظر فیش' },
                  { id: 'payment_review', label: 'بررسی فیش' },
                  { id: 'ready_to_ship', label: 'آماده ارسال' },
                  { id: 'shipped', label: 'ارسال شده' },
                  { id: 'delivered', label: 'تحویل' },
                  { id: 'cancelled', label: 'لغو' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    orderStatusFilter === f.id
                      ? 'bg-[var(--color-berry)] text-white border-[var(--color-berry)]'
                      : 'border-[var(--color-line)]'
                  }`}
                >
                  {f.label}
                  {f.id !== 'all' && (
                    <span className="mr-1 opacity-80">
                      {toPersianDigits(orders.filter((o) => o.status === f.id).length)}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-2 rounded-lg border border-[var(--color-line)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                چاپ
              </button>
              <button
                type="button"
                onClick={() => void downloadAuthedFile('/api/admin/export/orders.csv', 'barbibash-orders.csv')}
                className="px-3 py-2 rounded-lg border border-[var(--color-line)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={async () => {
                  const list = orders.filter((o) => o.status === 'ready_to_ship');
                  if (list.length === 0) {
                    onNotify('سفارش آماده ارسالی نیست');
                    return;
                  }
                  const shipLabel = (m?: string) =>
                    m === 'tipax' ? 'تیپاکس' : m === 'courier' ? 'پیک (هزینه در مقصد به پیک پرداخت شود)' : m === 'post' ? 'پست' : '—';
                  const lines = list.map((o, idx) => {
                    const items = (o.items || []).map((i) => `${i.name}×${i.quantity}`).join('، ') || '—';
                    const qty = (o.items || []).reduce((s, i) => s + i.quantity, 0);
                    return [
                      `${idx + 1}) ${o.trackingCode}`,
                      `اقلام: ${qty} قلم (${items})`,
                      `ارسال: ${shipLabel((o as { shippingMethod?: string }).shippingMethod)}`,
                      `گیرنده: ${o.customerName}`,
                      `موبایل: ${o.phone}`,
                      `آدرس: ${o.city}، ${o.address}`,
                      o.postalTrackingNumber ? `مرسوله: ${o.postalTrackingNumber}` : 'مرسوله: —',
                    ].join('\n');
                  });
                  const text = `لیست بسته‌بندی و ارسال (${list.length} سفارش)\n\n${lines.join('\n—\n')}`;
                  try {
                    await navigator.clipboard.writeText(text);
                    onNotify(`${list.length} سفارش آماده ارسال در کلیپ‌بورد کپی شد`);
                  } catch {
                    onNotify('کپی ناموفق — متن در کنسول مرورگر');
                    console.log(text);
                  }
                }}
                className="px-3 py-2 rounded-lg bg-[var(--color-berry)] text-white text-xs font-bold cursor-pointer"
              >
                پیام واحد ارسال
              </button>
            </div>
          </div>

          <div className="bg-[var(--color-surface)] rounded-xl border border-[var(--color-line)] overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[720px] text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)]">
                  <th className="py-2.5 px-3">کد</th>
                  <th className="py-2.5 px-3">مشتری</th>
                  <th className="py-2.5 px-3">مبلغ</th>
                  <th className="py-2.5 px-3">فیش</th>
                  <th className="py-2.5 px-3">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {orders
                  .filter((o) => orderStatusFilter === 'all' || o.status === orderStatusFilter)
                  .map((ord) => (
                    <tr key={ord.id} className="align-middle">
                      <td className="py-3 px-3">
                        <p className="font-mono font-bold">{ord.trackingCode}</p>
                        <p className="text-[10px] text-[var(--color-ink-subtle)] mt-0.5">{formatDateFa(ord.createdAt)}</p>
                      </td>
                      <td className="py-3 px-3 max-w-[220px]">
                        <p className="font-semibold">{ord.customerName}</p>
                        <p dir="ltr" className="font-mono text-[11px] text-right text-[var(--color-ink-muted)]">{ord.phone}</p>
                        <p className="text-[10px] text-[var(--color-ink-subtle)] mt-1">{ord.city} — {ord.address}</p>
                        <div className="mt-2 space-y-1">
                          <select
                            value={(ord as { shippingMethod?: string }).shippingMethod || ''}
                            onChange={async (e) => {
                              const v = e.target.value as 'post' | 'tipax' | 'courier' | '';
                              if (!v) return;
                              try {
                                const updated = await api.updateOrder(ord.id, { shippingMethod: v } as { status?: OrderStatus });
                                setOrders((prev) => prev.map((o) => (o.id === ord.id ? { ...o, ...updated, shippingMethod: v } : o)));
                                onNotify('نحوه ارسال ذخیره شد');
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'خطا');
                              }
                            }}
                            className="w-full px-1.5 py-1 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[10px]"
                          >
                            <option value="">نحوه ارسال…</option>
                            <option value="post">پست</option>
                            <option value="tipax">تیپاکس</option>
                            <option value="courier">پیک (هزینه در مقصد)</option>
                          </select>
                          <input
                            defaultValue={ord.postalTrackingNumber || ''}
                            placeholder="کد مرسوله"
                            className="w-full px-1.5 py-1 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-[10px] font-mono"
                            onBlur={async (e) => {
                              const val = e.target.value.trim();
                              if (val === (ord.postalTrackingNumber || '')) return;
                              try {
                                const updated = await api.updateOrder(ord.id, { postalTrackingNumber: val });
                                setOrders((prev) => prev.map((o) => (o.id === ord.id ? updated : o)));
                                onNotify(`کد مرسوله ${ord.trackingCode} ذخیره شد`);
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'خطا');
                              }
                            }}
                          />
                        </div>
                        {(ord.status === 'ready_to_ship' || ord.status === 'shipped') && (
                          <p className="mt-2 text-[10px] leading-relaxed bg-[var(--color-surface-muted)] rounded-lg p-2 text-[var(--color-ink-muted)] whitespace-pre-wrap">
                            {`ارسال ${toPersianDigits(ord.items?.reduce((s, i) => s + i.quantity, 0) || 0)} قلم (${(ord.items || []).map((i) => `${i.name}×${toPersianDigits(i.quantity)}`).join('، ') || '—'}) از طریق ${
                              (ord as { shippingMethod?: string }).shippingMethod === 'tipax'
                                ? 'تیپاکس'
                                : (ord as { shippingMethod?: string }).shippingMethod === 'courier'
                                  ? 'پیک (هزینه در مقصد به پیک پرداخت شود)'
                                  : (ord as { shippingMethod?: string }).shippingMethod === 'post'
                                    ? 'پست'
                                    : '—'
                            } برای ${ord.customerName} — موبایل ${ord.phone} — ${ord.city}، ${ord.address}${ord.postalTrackingNumber ? ` · مرسوله: ${ord.postalTrackingNumber}` : ''}`}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 tabular-nums font-semibold whitespace-nowrap">
                        {formatToman(ord.total)}
                      </td>
                      <td className="py-3 px-3">
                        {(ord as { paymentReceiptUrl?: string }).paymentReceiptUrl ? (
                          <div className="flex flex-col gap-1 items-start">
                            <button
                              type="button"
                              className="text-[var(--color-berry)] font-semibold cursor-pointer"
                              onClick={() =>
                                setReceiptPreview({
                                  url: (ord as { paymentReceiptUrl?: string }).paymentReceiptUrl!,
                                  code: ord.trackingCode,
                                  id: ord.id,
                                })
                              }
                            >
                              مشاهده فیش
                            </button>
                            {ord.status === 'payment_review' && (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="text-emerald-700 font-semibold cursor-pointer"
                                  onClick={async () => {
                                    try {
                                      const updated = await api.updateOrder(ord.id, { status: 'ready_to_ship' as OrderStatus });
                                      setOrders((prev) => prev.map((o) => (o.id === ord.id ? updated : o)));
                                      onNotify(`فیش ${ord.trackingCode} تأیید شد — آماده ارسال`);
                                      try {
                                        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                                          new Notification('باربی باش', { body: `فیش ${ord.trackingCode} تأیید شد` });
                                        }
                                      } catch { /* ignore */ }
                                    } catch (err) {
                                      onNotify(err instanceof Error ? err.message : 'خطا');
                                    }
                                  }}
                                >
                                  تأیید فیش
                                </button>
                                <button
                                  type="button"
                                  className="text-amber-700 font-semibold cursor-pointer"
                                  onClick={async () => {
                                    try {
                                      const updated = await api.updateOrder(ord.id, { status: 'confirmed' as OrderStatus });
                                      setOrders((prev) => prev.map((o) => (o.id === ord.id ? updated : o)));
                                      onNotify(`فیش ${ord.trackingCode} رد شد — منتظر فیش جدید`);
                                    } catch (err) {
                                      onNotify(err instanceof Error ? err.message : 'خطا');
                                    }
                                  }}
                                >
                                  رد فیش
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[var(--color-ink-subtle)]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={ord.status}
                          onChange={async (e) => {
                            try {
                              const next = e.target.value as OrderStatus;
                              if ((next === 'ready_to_ship' || next === 'shipped') && !(ord as { shippingMethod?: string }).shippingMethod) {
                                onNotify('ابتدا نحوه ارسال (پست / تیپاکس / پیک) را مشخص کنید');
                                return;
                              }
                              const updated = await api.updateOrder(ord.id, { status: next });
                              setOrders((prev) => prev.map((o) => (o.id === ord.id ? updated : o)));
                              const label = ORDER_STATUS_OPTIONS.find((x) => x.id === next)?.label || next;
                              onNotify(`${ord.trackingCode}: ${label}`);
                              try {
                                if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                                  new Notification('باربی باش — سفارش', { body: `${ord.trackingCode}: ${label}` });
                                }
                              } catch { /* ignore */ }
                            } catch (err) {
                              onNotify(err instanceof Error ? err.message : 'تغییر وضعیت ناموفق');
                            }
                          }}
                          className="px-2 py-1.5 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] max-w-[140px]"
                        >
                          {ORDER_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>{opt.label}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {receiptPreview && (
            <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/50" onClick={() => setReceiptPreview(null)}>
              <div
                className="bg-[var(--color-surface)] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-auto p-4 space-y-3 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">فیش {receiptPreview.code}</h3>
                  <button type="button" onClick={() => setReceiptPreview(null)} className="text-xs text-[var(--color-ink-muted)]">بستن</button>
                </div>
                <img src={receiptPreview.url} alt="فیش واریزی" className="w-full rounded-lg border border-[var(--color-line)]" />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    className="px-3 py-2 rounded-lg text-xs font-bold text-amber-800 border border-amber-200 cursor-pointer"
                    onClick={async () => {
                      try {
                        const updated = await api.updateOrder(receiptPreview.id, { status: 'confirmed' as OrderStatus });
                        setOrders((prev) => prev.map((o) => (o.id === receiptPreview.id ? updated : o)));
                        onNotify(`فیش ${receiptPreview.code} رد شد`);
                        setReceiptPreview(null);
                      } catch (err) {
                        onNotify(err instanceof Error ? err.message : 'خطا');
                      }
                    }}
                  >
                    رد فیش
                  </button>
                  <button
                    type="button"
                    className="px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white cursor-pointer"
                    onClick={async () => {
                      try {
                        const updated = await api.updateOrder(receiptPreview.id, { status: 'ready_to_ship' as OrderStatus });
                        setOrders((prev) => prev.map((o) => (o.id === receiptPreview.id ? updated : o)));
                        onNotify(`فیش ${receiptPreview.code} تأیید شد — آماده ارسال`);
                        setReceiptPreview(null);
                      } catch (err) {
                        onNotify(err instanceof Error ? err.message : 'خطا');
                      }
                    }}
                  >
                    تأیید فیش
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: COUPONS, REVIEWS, RESTOCK ALERTS */}
      {tab === 'engagement' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Coupons */}
          <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-4">
            <h2 className="text-sm font-bold">کدهای تخفیف</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.createCoupon({
                    code: cpnCode,
                    percent: Number(cpnPercent),
                    maxUses: Number(cpnMaxUses),
                  });
                  setCpnCode('');
                  await loadAdminData();
                  onNotify('کد تخفیف ایجاد شد.');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'خطا.');
                }
              }}
              className="space-y-2"
            >
              <input
                required
                dir="ltr"
                value={cpnCode}
                onChange={(e) => setCpnCode(e.target.value)}
                placeholder="SPRING10"
                className="w-full px-3 py-1.5 text-xs font-mono uppercase rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-left"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={cpnPercent}
                  onChange={(e) => setCpnPercent(e.target.value)}
                  placeholder="درصد"
                  className="px-3 py-1.5 text-xs rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
                />
                <input
                  type="number"
                  value={cpnMaxUses}
                  onChange={(e) => setCpnMaxUses(e.target.value)}
                  placeholder="سقف استفاده"
                  className="px-3 py-1.5 text-xs rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
                />
              </div>
              <button type="submit" className="w-full py-1.5 rounded bg-[var(--color-berry)] text-white text-xs font-semibold cursor-pointer">
                افزودن کد تخفیف
              </button>
            </form>
            <div className="divide-y divide-[var(--color-line)] text-xs">
              {coupons.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold">{c.code} · {toPersianDigits(c.percent)}٪</p>
                    <p className="text-[var(--color-ink-subtle)]">مصرف: {toPersianDigits(c.usedCount)} از {toPersianDigits(c.maxUses)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.toggleCoupon(c.id, !c.active);
                          await loadAdminData();
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'تغییر وضعیت کد تخفیف ناموفق بود.');
                        }
                      }}
                      className={`cursor-pointer ${c.active ? 'text-[var(--color-berry)]' : 'text-[var(--color-ink-subtle)]'}`}
                    >
                      {c.active ? 'فعال' : 'غیرفعال'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.deleteCoupon(c.id);
                          await loadAdminData();
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'حذف کد تخفیف ناموفق بود.');
                        }
                      }}
                      className="text-[var(--color-danger)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Reviews moderation */}
          <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-4">
            <h2 className="text-sm font-bold">مدیریت نظرات مشتریان</h2>
            <div className="divide-y divide-[var(--color-line)] text-xs max-h-96 overflow-y-auto">
              {reviews.map((r) => (
                <div key={r.id} className="py-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-bold">{r.authorName} ({toPersianDigits(r.rating)}/۵)</span>
                    <span className={r.approved ? 'text-[var(--color-berry)]' : 'text-[var(--color-warning)]'}>
                      {r.approved ? 'تاییدشده' : 'در انتظار'}
                    </span>
                  </div>
                  <p className="text-[var(--color-ink-muted)] leading-relaxed">{r.comment}</p>
                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.approveReview(r.id, !r.approved);
                          await Promise.all([onDataChange(), loadAdminData()]);
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'تغییر وضعیت نظر ناموفق بود.');
                        }
                      }}
                      className="text-[var(--color-berry)] font-semibold cursor-pointer"
                    >
                      {r.approved ? 'مخفی کردن' : 'تایید و انتشار'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.deleteReview(r.id);
                          await Promise.all([onDataChange(), loadAdminData()]);
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'حذف نظر ناموفق بود.');
                        }
                      }}
                      className="text-[var(--color-danger)] cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Restock Alerts */}
          <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-4">
            <h2 className="text-sm font-bold">درخواست‌های اطلاع موجودی</h2>
            {alerts.length === 0 ? (
              <p className="text-xs text-[var(--color-ink-subtle)]">فعلاً درخواستی ثبت نشده است.</p>
            ) : (
              <div className="divide-y divide-[var(--color-line)] text-xs">
                {alerts.map((a) => (
                  <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{a.productName}</p>
                      <p dir="ltr" className="font-mono text-[var(--color-ink-muted)] text-right">{a.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.markAlertNotified(a.id, !a.notified);
                          await loadAdminData();
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'به‌روزرسانی وضعیت اعلان ناموفق بود.');
                        }
                      }}
                      className={`text-[11px] font-semibold cursor-pointer ${a.notified ? 'text-[var(--color-ink-subtle)]' : 'text-[var(--color-berry)]'}`}
                    >
                      {a.notified ? 'اطلاع داده شد' : 'علامت اطلاع'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-6">

        {/* Market intelligence */}
        <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--color-ink)]">بازار و قیمت — گزارش سبد فعلی</h2>
              <p className="text-[11px] text-[var(--color-ink-muted)] mt-1 max-w-2xl">
                برای هر محصول، کف / میانه / سقف پیشنهادی بر اساس دسته و نوع کالا (داروخانه‌ای ایران) محاسبه می‌شود.
                این اعداد راهنمای قیمت‌گذاری‌اند نه فید لحظه‌ای ترب؛ هر چند ماه یک‌بار بازه را بازبینی کنید.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {[
                { k: 'below_floor', l: 'زیر کف', c: 'bg-red-50 text-red-800 border-red-200' },
                { k: 'low', l: 'پایین', c: 'bg-amber-50 text-amber-900 border-amber-200' },
                { k: 'mid', l: 'میانه', c: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
                { k: 'high', l: 'بالا', c: 'bg-sky-50 text-sky-900 border-sky-200' },
                { k: 'above_ceiling', l: 'بالای سقف', c: 'bg-fuchsia-50 text-fuchsia-900 border-fuchsia-200' },
              ].map((x) => (
                <span key={x.k} className={`px-2 py-1 rounded-full border ${x.c}`}>
                  {x.l}: {toPersianDigits(pricePositionSummary[x.k] || 0)}
                </span>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[420px] overflow-y-auto border border-[var(--color-line)] rounded-xl">
            <table className="w-full text-xs text-right">
              <thead className="sticky top-0 bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)]">
                <tr>
                  <th className="p-2.5 font-semibold">محصول</th>
                  <th className="p-2.5 font-semibold">قیمت فعلی</th>
                  <th className="p-2.5 font-semibold">کف</th>
                  <th className="p-2.5 font-semibold">میانه پیشنهادی</th>
                  <th className="p-2.5 font-semibold">سقف</th>
                  <th className="p-2.5 font-semibold">موقعیت</th>
                  <th className="p-2.5 font-semibold">اختلاف از میانه</th>
                  <th className="p-2.5 font-semibold">اقدام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {skuPriceReports.map((row) => {
                  const posColor: Record<string, string> = {
                    below_floor: 'text-[var(--color-danger)]',
                    low: 'text-amber-700 dark:text-amber-300',
                    mid: 'text-emerald-700 dark:text-emerald-300',
                    high: 'text-sky-700 dark:text-sky-300',
                    above_ceiling: 'text-fuchsia-700 dark:text-fuchsia-300',
                    unknown: 'text-[var(--color-ink-subtle)]',
                  };
                  return (
                    <tr key={row.product.id} className="hover:bg-[var(--color-surface-muted)]/70 dark:hover:bg-[var(--color-surface-muted)]/50">
                      <td className="p-2.5">
                        <p className="font-semibold text-[var(--color-ink)] max-w-[180px] truncate">{row.product.name}</p>
                        <p className="text-[10px] text-[var(--color-ink-subtle)]">{row.band.label}</p>
                      </td>
                      <td className="p-2.5 tabular-nums font-medium">{formatToman(row.product.price)}</td>
                      <td className="p-2.5 tabular-nums text-[var(--color-ink-muted)]">{formatToman(row.band.floor)}</td>
                      <td className="p-2.5 tabular-nums font-semibold text-[var(--color-berry)]">{formatToman(row.suggestedPrice)}</td>
                      <td className="p-2.5 tabular-nums text-[var(--color-ink-muted)]">{formatToman(row.band.ceiling)}</td>
                      <td className={`p-2.5 font-semibold ${posColor[row.position] || ''}`}>{row.positionLabel}</td>
                      <td className="p-2.5 tabular-nums">
                        {row.deltaFromMid === 0
                          ? '—'
                          : `${row.deltaFromMid > 0 ? '+' : ''}${toPersianDigits(row.deltaPercentFromMid)}٪`}
                      </td>
                      <td className="p-2.5">
                        <button
                          type="button"
                          title={row.advice}
                          onClick={() => openEditProductModal(row.product)}
                          className="px-2 py-1 rounded bg-[var(--color-berry)] text-white text-[10px] cursor-pointer"
                        >
                          ویرایش قیمت
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-[var(--color-ink-subtle)]">
            روی «ویرایش قیمت» بزنید تا محصول در مودال باز شود. راهنمای هر ردیف با نگه داشتن نشانگر روی دکمه دیده می‌شود.
          </p>
        </div>

                
        {analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-4">
            <h2 className="text-sm font-bold">پربازدیدترین محصولات و کلیک واتساپ</h2>
            <div className="space-y-3 text-xs">
              {products.map((p) => {
                const views = analytics.productViews[p.id] || 0;
                const wa = analytics.whatsappClicks[p.id] || 0;
                const cartAdds = analytics.addToCartCount[p.id] || 0;
                const maxViews = Math.max(1, ...Object.values(analytics.productViews));
                return (
                  <div key={p.id} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">{p.name}</span>
                      <span className="text-[var(--color-ink-muted)] tabular-nums">
                        بازدید {toPersianDigits(views)} · سبد {toPersianDigits(cartAdds)} · واتساپ {toPersianDigits(wa)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--color-surface)] dark:bg-[var(--color-surface-muted)] overflow-hidden">
                      <div className="h-full bg-[var(--color-berry)]" style={{ width: `${(views / maxViews) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6">
            <div className="p-6 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-3">
              <h2 className="text-sm font-bold">کلیدواژه‌های جستجوشده در سایت</h2>
              <div className="flex flex-wrap gap-3 text-xs text-[var(--color-ink-muted)]">
                {Object.entries(analytics.searchQueries).map(([q, count]) => (
                  <span key={q}>
                    {q} ({toPersianDigits(count)})
                  </span>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-3">
              <h2 className="text-sm font-bold">تاریخچه تغییرات قیمت (Audit Log)</h2>
              {priceLogs.length === 0 ? (
                <p className="text-xs text-[var(--color-ink-subtle)]">هنوز تغییر قیمتی ثبت نشده است.</p>
              ) : (
                <div className="divide-y divide-[var(--color-line)] text-xs max-h-64 overflow-y-auto">
                  {priceLogs.map((log) => (
                    <div key={log.id} className="py-2 flex justify-between gap-3">
                      <span>{log.productName} · {log.reason}</span>
                      <span className="tabular-nums shrink-0 text-[var(--color-ink-muted)]">
                        {formatToman(log.oldPrice)} ← {formatToman(log.newPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        )}
        </div>
      )}



      {/* COMPETITORS STUDIO */}
      {tab === 'competitors' && (
        <div className="space-y-5">
<div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--color-ink)]">رصد هوشمند رقبا</h2>
              <p className="text-[11px] text-[var(--color-ink-muted)] mt-1 leading-relaxed max-w-3xl">
                رقبا به‌صورت خودکار از کاتالوگ بازار شناسایی می‌شوند و در صف «در انتظار تأیید» می‌آیند.
                پس از تأیید به منابع استخراج قیمت/محصول می‌پیوندند؛ در صورت رد در لیست ردشده می‌مانند.
                هر سه لیست پایدار و قابل ویرایش‌اند (بعد از رفرش پاک نمی‌شوند). ورود دستی دامنه هم فعال است.
              </p>
            </div>
            <button
              type="button"
              className="px-3 py-2 rounded-lg bg-[var(--color-berry)] text-white text-xs font-semibold cursor-pointer"
              onClick={() => {
                const { added } = runAutoDiscovery(products.map((pr) => pr.name));
                reloadSourceLists();
                onNotify(
                  added.length
                    ? `${toPersianDigits(added.length)} رقیب احتمالی جدید به صف بررسی اضافه شد.`
                    : 'رقیب جدیدی برای افزودن یافت نشد؛ لیست‌ها به‌روز هستند.'
                );
              }}
            >
              شناسایی خودکار رقبا
            </button>
          </div>

          <p className="text-[10px] text-[var(--color-ink-subtle)] leading-relaxed">{CLAIMS_NEUTRAL_POLICY}</p>

          {/* PENDING */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--color-ink)]">
                صف بررسی (شناسایی‌شده) · {toPersianDigits(pendingSources.length)}
              </p>
            </div>
            {pendingSources.length === 0 ? (
              <p className="text-[11px] text-[var(--color-ink-subtle)]">موردی در صف نیست. «شناسایی خودکار رقبا» را بزنید یا دامنه دستی وارد کنید.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {pendingSources.map((c) => (
                  <div
                    key={`pending-${c.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50/60 dark:bg-[var(--color-warning)] dark:border-amber-900/40"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[var(--color-ink)]">{c.name}</p>
                      <p className="text-[10px] text-[var(--color-ink-muted)]" dir="ltr">{c.domain}</p>
                      <p className="text-[10px] text-[var(--color-ink-subtle)] mt-0.5 leading-relaxed">{c.discoveryReason || c.why}</p>
                      <p className="text-[10px] text-[var(--color-ink-subtle)]">
                        تناسب {toPersianDigits(c.fitScore)} · {tierLabel(c.tier)} ·{' '}
                        {c.source === 'auto_catalog' ? 'خودکار' : c.source === 'auto_ai' ? 'هوشمند' : 'دستی'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md bg-emerald-700 text-white text-[10px] font-semibold cursor-pointer"
                        onClick={() => {
                          approveCompetitorSource(c);
                          reloadSourceLists();
                          onNotify(`«${c.name}» به منابع تأییدشده اضافه شد.`);
                        }}
                      >
                        تأیید
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md bg-red-700 text-white text-[10px] font-semibold cursor-pointer"
                        onClick={() => {
                          rejectCompetitorSource(c);
                          reloadSourceLists();
                          onNotify(`«${c.name}» رد شد.`);
                        }}
                      >
                        رد
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md border border-[var(--color-line)] text-[10px] cursor-pointer"
                        onClick={() =>
                          setEditingSource({
                            status: 'pending',
                            id: c.id,
                            name: c.name,
                            domain: c.domain,
                            why: c.why,
                          })
                        }
                      >
                        ویرایش
                      </button>
                      {c.url ? (
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-md border border-[var(--color-line)] text-[10px] text-[var(--color-berry)]"
                        >
                          مشاهده
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* APPROVED */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-line)]">
            <p className="text-xs font-semibold text-[var(--color-ink)]">
              منابع تأییدشده (استخراج قیمت و محصول) · {toPersianDigits(approvedSources.length)}
       
            {(() => {
              const missingImgCount = products.filter(
                (pr) => !pr.imageUrl?.trim() && !(pr.gallery && pr.gallery.some((g) => String(g || '').trim()))
              ).length;
              return (
                <div className="mt-2 mb-2 p-3 rounded-xl border border-sky-200 bg-sky-50/60 dark:bg-[var(--color-surface-muted)] dark:border-sky-900/40 space-y-2">
                  <p className="text-[11px] text-[var(--color-ink)] leading-relaxed">
                    <span className="font-bold text-sky-800 dark:text-sky-200">تکمیل خودکار تصویر: </span>
                    {missingImgCount > 0
                      ? `${toPersianDigits(missingImgCount)} محصول بدون تصویر. ابتدا روی منبع تأییدشده «استخراج محصولات» بزنید (ایندکس تصویر ساخته می‌شود)، بعد این دکمه را بزنید — بدون خزیدن دوباره.`
                      : 'همه محصولات تصویر دارند.'}
                  </p>
                  <button
                    type="button"
                    disabled={
                      autoFillImagesLoading ||
                      approvedSources.length === 0 ||
                      missingImgCount === 0
                    }
                    onClick={async () => {
                      setAutoFillImagesLoading(true);
                      setAutoFillImagesReport(null);
                      try {
                        const domains = approvedSources.map((c) => c.domain).filter(Boolean);
                        const hints =
                          domainScanResult?.products
                            ?.filter((h) => h.imageUrl && h.name)
                            .map((h) => ({
                              name: h.name,
                              imageUrl: h.imageUrl,
                              domain: domainScanResult.domain,
                              pageUrl: h.url,
                            })) || [];
                        const res = await api.autoFillMissingImages({
                          domains,
                          hints,
                          minScore: 50,
                        });
                        await onDataChange();
                        const cand = (res as { candidateCount?: number }).candidateCount ?? 0;
                        const detail =
                          res.skipped?.[0]?.reason
                            ? ` نمونه علت: ${res.skipped[0].reason}`
                            : '';
                        setAutoFillImagesReport({
                          message: `${res.message || 'انجام شد.'}${cand ? ` · کاندید تصویر: ${toPersianDigits(cand)}` : ''}${detail}`,
                          updated: res.updated?.length || 0,
                          skipped: res.skipped?.length || 0,
                          missing: res.missingCount || 0,
                        });
                        onNotify(
                          res.updated?.length
                            ? `${toPersianDigits(res.updated.length)} تصویر از منابع تأییدشده اضافه شد.`
                            : `${res.message || 'تصویر جدیدی اعمال نشد.'}${cand ? ` (کاندید: ${toPersianDigits(cand)})` : ''}`
                        );
                      } catch (err) {
                        onNotify(err instanceof Error ? err.message : 'خطا در تکمیل خودکار تصاویر.');
                      } finally {
                        setAutoFillImagesLoading(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {autoFillImagesLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {autoFillImagesLoading
                        ? 'در حال تطبیق و ایمپورت...'
                        : 'تکمیل سریع تصویر از ایندکس اسکن'}
                    </span>
                  </button>
                  {autoFillImagesReport && (
                    <p className="text-[10px] text-[var(--color-ink-muted)] dark:text-[var(--color-line)]">
                      {autoFillImagesReport.message}
                      {autoFillImagesReport.updated > 0
                        ? ` · به‌روز: ${toPersianDigits(autoFillImagesReport.updated)}`
                        : ''}
                      {autoFillImagesReport.skipped > 0
                        ? ` · بدون تطبیق: ${toPersianDigits(autoFillImagesReport.skipped)}`
                        : ''}
                    </p>
                  )}
                </div>
              );
            })()}

                 </p>
            {approvedSources.length === 0 ? (
              <p className="text-[11px] text-[var(--color-ink-subtle)]">هنوز منبعی تأیید نشده است.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {approvedSources.map((c) => (
                  <div
                    key={`approved-${c.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 dark:bg-[var(--color-success)] dark:border-emerald-900/40"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold">{c.name}</p>
                      <p className="text-[10px] text-[var(--color-ink-muted)]" dir="ltr">{c.domain}</p>
                      <p className="text-[10px] text-[var(--color-ink-subtle)]">{c.why}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md bg-[var(--color-berry)] text-white text-[10px] font-semibold cursor-pointer"
                        disabled={domainScanLoading}
                        onClick={async () => {
                          setCompetitorDomainDraft(c.domain);
                          setDomainScanLoading(true);
                          setDomainScanError(null);
                          setDomainScanResult(null);
                          try {
                            const res = await api.competitorDomainScan({
                              domain: c.domain,
                              url: c.url,
                              existingProducts: products.slice(0, 100).map((pr) => ({
                                id: pr.id,
                                name: pr.name,
                                category: pr.category,
                                price: pr.price,
                                ingredients: pr.ingredients || [],
                                benefits: pr.benefits || [],
                                shortDescription: pr.shortDescription,
                                description: (pr.description || '').slice(0, 1200),
                              })),
                            });
                            if ((res as { error?: string }).error) throw new Error((res as { error?: string }).error);
                            setDomainScanResult(res as DomainScanResult);
                            const adds: Record<number, boolean> = {};
                            const enr: Record<number, boolean> = {};
                            (res.products || []).forEach((hit, i) => {
                              if (hit.action === 'add_new') adds[i] = true;
                              if (hit.action === 'enrich_existing') enr[i] = true;
                            });
                            setSelectedScanAdds(adds);
                            setSelectedScanEnrich(enr);
                            onNotify(`استخراج از ${c.domain}: ${toPersianDigits((res.products || []).length)} محصول`);
                          } catch (err) {
                            setDomainScanError(err instanceof Error ? err.message : 'خطا در اسکن');
                          } finally {
                            setDomainScanLoading(false);
                          }
                        }}
                      >
                        استخراج محصولات
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md border border-[var(--color-line)] text-[10px] cursor-pointer"
                        onClick={() =>
                          setEditingSource({
                            status: 'approved',
                            id: c.id,
                            name: c.name,
                            domain: c.domain,
                            why: c.why,
                          })
                        }
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md bg-amber-600 text-white text-[10px] cursor-pointer"
                        onClick={() => {
                          restoreToPending(c, 'بازگشت از تأییدشده به صف بررسی');
                          reloadSourceLists();
                        }}
                      >
                        به صف بررسی
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md bg-red-700 text-white text-[10px] cursor-pointer"
                        onClick={() => {
                          rejectCompetitorSource(c, 'رد پس از تأیید');
                          reloadSourceLists();
                        }}
                      >
                        رد
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* REJECTED */}
          <div className="space-y-2 pt-2 border-t border-[var(--color-line)]">
            <p className="text-xs font-semibold text-[var(--color-ink)]">
              منابع ردشده · {toPersianDigits(rejectedSources.length)}
            </p>
            {rejectedSources.length === 0 ? (
              <p className="text-[11px] text-[var(--color-ink-subtle)]">لیست ردشده خالی است.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {rejectedSources.map((c) => (
                  <div
                    key={`rejected-${c.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-red-200 bg-red-50/40 dark:bg-[var(--color-danger)] dark:border-red-900/40"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold">{c.name}</p>
                      <p className="text-[10px] text-[var(--color-ink-muted)]" dir="ltr">{c.domain}</p>
                      <p className="text-[10px] text-[var(--color-ink-subtle)]">{c.why}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md bg-emerald-700 text-white text-[10px] cursor-pointer"
                        onClick={() => {
                          approveCompetitorSource(c, 'تأیید پس از رد قبلی');
                          reloadSourceLists();
                        }}
                      >
                        تأیید مجدد
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md bg-amber-600 text-white text-[10px] cursor-pointer"
                        onClick={() => {
                          restoreToPending(c);
                          reloadSourceLists();
                        }}
                      >
                        به صف بررسی
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md border border-[var(--color-line)] text-[10px] cursor-pointer"
                        onClick={() =>
                          setEditingSource({
                            status: 'rejected',
                            id: c.id,
                            name: c.name,
                            domain: c.domain,
                            why: c.why,
                          })
                        }
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 rounded-md text-red-800 text-[10px] cursor-pointer"
                        onClick={() => {
                          removeFromRejected(c.id);
                          reloadSourceLists();
                        }}
                      >
                        حذف دائم
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Manual domain entry */}
          <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-[var(--color-line)]">
            <label className="flex-1 min-w-[200px] space-y-1 text-xs">
              <span className="font-semibold">افزودن دستی دامنه</span>
              <input
                value={competitorDomainDraft}
                onChange={(e) => {
                  setCompetitorDomainDraft(e.target.value);
                  setCompetitorDomainHint(null);
                  setDomainScanError(null);
                }}
                placeholder="مثلاً www.example-shop.ir"
                className="w-full px-3 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
                dir="ltr"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const scored = scoreUnknownDomainRelaxed(competitorDomainDraft);
                if (!scored.domain) {
                  setCompetitorDomainHint('دامنه معتبر وارد کنید.');
                  return;
                }
                // already decided?
                const inApproved = approvedSources.find(
                  (c) => c.domain === scored.domain || scored.domain.endsWith(c.domain)
                );
                const inRejected = rejectedSources.find(
                  (c) => c.domain === scored.domain || scored.domain.endsWith(c.domain)
                );
                const inPending = pendingSources.find(
                  (c) => c.domain === scored.domain || scored.domain.endsWith(c.domain)
                );
                if (inApproved) {
                  setCompetitorDomainHint(`قبلاً تأیید شده: ${inApproved.name}`);
                  return;
                }
                if (inRejected) {
                  setCompetitorDomainHint(`در لیست ردشده است: ${inRejected.name} — از همان‌جا تأیید مجدد کنید.`);
                  return;
                }
                if (inPending) {
                  setCompetitorDomainHint(`در صف بررسی است: ${inPending.name}`);
                  return;
                }
                const profile = upsertCustomCompetitor({
                  domain: scored.domain,
                  name: scored.domain,
                  url: `https://${scored.domain}/`,
                  fitScore: scored.fitScore,
                  tier: scored.tier === 'avoid' ? 'risky' : scored.tier,
                  segments: ['weight_loss'],
                  why: scored.why,
                });
                // add to pending for explicit approve/reject
                restoreToPending(
                  {
                    ...profile,
                    discoveryReason: `ورود دستی — ${scored.why}`,
                    source: 'manual',
                    status: 'pending',
                    discoveredAt: new Date().toISOString(),
                  } as CompetitorSourceRecord,
                  `ورود دستی — تناسب ${scored.fitScore}`
                );
                setCompetitorDomainHint(
                  `به صف بررسی اضافه شد · تناسب ${toPersianDigits(scored.fitScore)} · ${tierLabel(scored.tier === 'avoid' ? 'risky' : scored.tier)}`
                );
                setCompetitorDomainDraft('');
                reloadSourceLists();
              }}
              className="px-3 py-2 rounded-lg bg-[var(--color-ink)] text-white text-xs font-semibold cursor-pointer"
            >
              افزودن به صف بررسی
            </button>
            <button
              type="button"
              disabled={domainScanLoading || !competitorDomainDraft.trim()}
              onClick={async () => {
                setDomainScanLoading(true);
                setDomainScanError(null);
                setDomainScanResult(null);
                setSelectedScanAdds({});
                setSelectedScanEnrich({});
                try {
                  const scored = scoreUnknownDomainRelaxed(competitorDomainDraft);
                  setCompetitorDomainHint(
                    scored.domain
                      ? `پیش‌ارزیابی: ${toPersianDigits(scored.fitScore)} · ${tierLabel(scored.tier)}`
                      : null
                  );
                  const draft = competitorDomainDraft.trim();
                  const res = await api.competitorDomainScan({
                    domain: draft,
                    url: draft.startsWith('http')
                      ? draft
                      : draft.includes('/')
                        ? `https://${draft.replace(/^\/+/, '')}`
                        : undefined,
                    existingProducts: products.slice(0, 100).map((pr) => ({
                      id: pr.id,
                      name: pr.name,
                      category: pr.category,
                      price: pr.price,
                      ingredients: pr.ingredients || [],
                      benefits: pr.benefits || [],
                      shortDescription: pr.shortDescription,
                      description: (pr.description || '').slice(0, 1200),
                    })),
                  });
                  if ((res as { error?: string }).error) throw new Error((res as { error?: string }).error);
                  setDomainScanResult(res as DomainScanResult);
                  const adds: Record<number, boolean> = {};
                  const enr: Record<number, boolean> = {};
                  (res.products || []).forEach((hit, i) => {
                    if (hit.action === 'add_new') adds[i] = true;
                    if (hit.action === 'enrich_existing') enr[i] = true;
                  });
                  setSelectedScanAdds(adds);
                  setSelectedScanEnrich(enr);
                  if (scored.domain && scored.fitScore >= 25) {
                    const profile = upsertCustomCompetitor({
                      domain: scored.domain,
                      name: res.siteTitle || scored.domain,
                      url: res.url || `https://${scored.domain}/`,
                      fitScore: res.fitScore || scored.fitScore,
                      tier:
                        ((res.tier as CompetitorProfile['tier']) || scored.tier) === 'avoid'
                          ? 'risky'
                          : ((res.tier as CompetitorProfile['tier']) || scored.tier),
                      why: res.why || scored.why,
                    });
                    restoreToPending(
                      {
                        ...profile,
                        discoveryReason: res.why || scored.why,
                        source: 'manual',
                        status: 'pending',
                        discoveredAt: new Date().toISOString(),
                      } as CompetitorSourceRecord,
                      'اسکن دستی دامنه'
                    );
                    reloadSourceLists();
                  }
                  onNotify(`استخراج شد: ${toPersianDigits((res.products || []).length)} محصول`);
                } catch (err) {
                  setDomainScanError(err instanceof Error ? err.message : 'خطا در اسکن دامنه');
                } finally {
                  setDomainScanLoading(false);
                }
              }}
              className="px-3 py-2 rounded-lg bg-[var(--color-berry)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {domainScanLoading ? 'در حال استخراج…' : 'اسکن + استخراج محصولات'}
            </button>
          </div>
          {competitorDomainHint && (
            <p className="text-[11px] text-[var(--color-ink-muted)]">{competitorDomainHint}</p>
          )}
          {domainScanError && (
            <p className="text-[11px] text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{domainScanError}</p>
          )}

          {/* Edit modal inline */}
          {editingSource && (
            <div className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-muted)] space-y-2">
              <p className="text-xs font-bold">ویرایش منبع</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <label className="text-[11px] space-y-1">
                  <span>نام</span>
                  <input
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] text-xs"
                    value={editingSource.name}
                    onChange={(e) => setEditingSource({ ...editingSource, name: e.target.value })}
                  />
                </label>
                <label className="text-[11px] space-y-1">
                  <span>دامنه</span>
                  <input
                    dir="ltr"
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] text-xs"
                    value={editingSource.domain}
                    onChange={(e) => setEditingSource({ ...editingSource, domain: e.target.value })}
                  />
                </label>
                <label className="text-[11px] space-y-1 md:col-span-1">
                  <span>توضیح</span>
                  <input
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] text-xs"
                    value={editingSource.why}
                    onChange={(e) => setEditingSource({ ...editingSource, why: e.target.value })}
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg bg-[var(--color-ink)] text-white text-[11px] font-semibold cursor-pointer"
                  onClick={() => {
                    updateSourceRecord(editingSource.status, editingSource.id, {
                      name: editingSource.name,
                      domain: editingSource.domain,
                      why: editingSource.why,
                      url: `https://${editingSource.domain.replace(/^https?:\/\//, '').replace(/\/$/, '')}/`,
                    });
                    setEditingSource(null);
                    reloadSourceLists();
                    onNotify('منبع به‌روزرسانی شد.');
                  }}
                >
                  ذخیره
                </button>
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg border border-[var(--color-line)] text-[11px] cursor-pointer"
                  onClick={() => setEditingSource(null)}
                >
                  انصراف
                </button>
              </div>
            </div>
          )}

          {/* Scan results (same as before, condensed) */}
          {domainScanResult && (
            <div className="space-y-3 border border-[var(--color-line)] rounded-xl p-3 bg-[var(--color-surface-muted)]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink)]">
                    نتیجه اسکن: {domainScanResult.siteTitle || domainScanResult.domain}
                  </p>
                  <p className="text-[11px] text-[var(--color-ink-muted)] mt-0.5">
                    تناسب {toPersianDigits(domainScanResult.fitScore)} ·{' '}
                    {tierLabel(domainScanResult.tier as CompetitorProfile['tier'])} — {domainScanResult.why}
                  </p>
                  {domainScanResult.siteSummary && (
                    <p className="text-[11px] text-[var(--color-ink-muted)] mt-1 leading-relaxed">{domainScanResult.siteSummary}</p>
                  )}
                </div>
                <a
                  href={domainScanResult.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-[var(--color-berry)] font-semibold"
                  dir="ltr"
                >
                  {domainScanResult.domain}
                </a>
              </div>
              <p className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-1.5">
                {domainScanResult.claimsPolicyNote}
              </p>
              <div className="max-h-[420px] overflow-y-auto space-y-2">
                {(domainScanResult.products || []).length === 0 ? (
                  <p className="text-xs text-[var(--color-ink-subtle)]">محصولی استخراج نشد.</p>
                ) : (
                  domainScanResult.products.map((hit, idx) => (
                    <div
                      key={`${hit.name}-${idx}`}
                      className="p-2.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          {hit.imageUrl ? (
                            <img
                              src={hit.imageUrl}
                              alt=""
                              className="w-12 h-12 rounded-lg object-cover border border-[var(--color-line)] shrink-0"
                              loading="lazy"
                              referrerPolicy="no-referrer"
                            />
                          ) : null}
                          <p className="text-xs font-bold">{hit.name}</p>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full ${
                            hit.action === 'enrich_existing'
                              ? 'bg-sky-50 text-sky-900'
                              : hit.action === 'add_new'
                                ? 'bg-emerald-50 text-emerald-900'
                                : 'bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)]'
                          }`}
                        >
                          {hit.action === 'enrich_existing'
                            ? 'ارتقای مشابه'
                            : hit.action === 'add_new'
                              ? 'محصول جدید'
                              : 'رد / نامرتبط'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[10px] text-[var(--color-ink-muted)]">
                        {typeof hit.price === 'number' && <span>قیمت: {formatToman(hit.price)}</span>}
                        {hit.packCount && <span>تعداد: {hit.packCount}</span>}
                        {hit.origin && <span>مبدأ: {hit.origin}</span>}
                        {hit.matchedProductName && (
                          <span className="text-[var(--color-berry)]">مشابه: {hit.matchedProductName}</span>
                        )}
                      </div>
                      {hit.shortDescription && (
                        <p className="text-[11px] leading-relaxed">{hit.shortDescription}</p>
                      )}
                      {hit.ingredients && hit.ingredients.length > 0 && (
                        <div className="text-[10px] text-[var(--color-ink-muted)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] rounded-lg px-2 py-1.5">
                          <span className="font-semibold text-[var(--color-berry)]">
                            ترکیبات رقیب ({toPersianDigits(hit.ingredients.length)})
                            {hit.ingredientsRicher ? ' · کامل‌تر از شما' : ''}:
                          </span>{' '}
                          <span className="leading-relaxed">{hit.ingredients.join('، ')}</span>
                        </div>
                      )}
                      {hit.enrichNotes && (
                        <p className="text-[10px] text-sky-800">ارتقای پیشنهادی: {hit.enrichNotes}</p>
                      )}
                      {(hit.claims?.length || hit.weightClaims?.length) ? (
                        <div className="flex flex-wrap gap-1">
                          {(hit.claims || []).map((cl) => (
                            <span key={cl} className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--color-surface-muted)] text-[var(--color-berry)]">
                              {cl}
                            </span>
                          ))}
                          {(hit.weightClaims || []).map((cl) => (
                            <span key={cl} className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-900">
                              {cl}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-3 pt-1">
                        {hit.action === 'enrich_existing' && hit.matchedProductId && (
                          <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!selectedScanEnrich[idx]}
                              onChange={(e) =>
                                setSelectedScanEnrich((prev) => ({ ...prev, [idx]: e.target.checked }))
                              }
                            />
                            اعمال ارتقا
                          </label>
                        )}
                        {hit.action === 'add_new' && (
                          <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={!!selectedScanAdds[idx]}
                              onChange={(e) =>
                                setSelectedScanAdds((prev) => ({ ...prev, [idx]: e.target.checked }))
                              }
                            />
                            افزودن پیش‌نویس
                          </label>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  className="px-3 py-2 rounded-lg bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                  onClick={async () => {
                    if (!domainScanResult) return;
                    let n = 0;
                    for (let i = 0; i < domainScanResult.products.length; i++) {
                      if (!selectedScanEnrich[i]) continue;
                      const hit = domainScanResult.products[i];
                      if (!hit.matchedProductId) continue;
                      const target = products.find((pr) => pr.id === hit.matchedProductId);
                      if (!target) continue;
                      const payload: Record<string, unknown> = {};

                      // توضیحات: همیشه نسخهٔ غنی‌تر (طولانی‌تر و با جزئیات بیشتر)
                      if (hit.shortDescription) {
                        const cur = target.shortDescription || '';
                        if (hit.shortDescription.length >= cur.length * 0.9 || hit.shortDescription.length > cur.length) {
                          if (hit.shortDescription.length > cur.length || /mg|mg\b|عصاره|استاندارد/.test(hit.shortDescription)) {
                            payload.shortDescription = hit.shortDescription;
                          }
                        }
                      }
                      if (hit.description) {
                        const cur = target.description || '';
                        if (hit.description.length > cur.length || hit.description.split(/\n/).length > cur.split(/\n/).length) {
                          payload.description = hit.description;
                        } else if (hit.ingredients?.length && hit.ingredients.length > (target.ingredients || []).length) {
                          // حتی اگر توضیح کوتاه‌تر بود، بلوک ترکیبات را به توضیح اضافه کن
                          const ingBlock = '\n\nترکیبات:\n' + hit.ingredients.map((x) => `• ${x}`).join('\n');
                          if (!cur.includes(hit.ingredients[0].slice(0, 12))) {
                            payload.description = (cur + ingBlock).trim();
                          }
                        }
                      }

                      // ترکیبات: اگر رقیب مفصل‌تر است، جایگزین کامل (نه ادغام مبهم)
                      if (hit.ingredients && hit.ingredients.length > 0) {
                        const ours = target.ingredients || [];
                        const richer =
                          hit.ingredientsRicher ||
                          hit.ingredients.length > ours.length ||
                          hit.ingredients.some((x) => /\d+\s*mg|\d+\s*mcg|٪|%|استاندارد/i.test(x)) ||
                          hit.ingredients.join('').length > ours.join('').length * 1.2;
                        if (richer) {
                          payload.ingredients = hit.ingredients.slice(0, 40);
                        } else {
                          const merged = Array.from(new Set([...ours, ...hit.ingredients]));
                          if (merged.length > ours.length) payload.ingredients = merged.slice(0, 40);
                        }
                      }

                      if (hit.benefits?.length) {
                        const merged = Array.from(new Set([...(target.benefits || []), ...hit.benefits]));
                        if (merged.length > (target.benefits || []).length || hit.benefits.join('').length > (target.benefits || []).join('').length) {
                          payload.benefits = merged.slice(0, 16);
                        }
                      }

                      if (hit.usage && (!target.usage || hit.usage.length > target.usage.length)) {
                        payload.usage = hit.usage;
                      }
                      if (hit.safetyNote && (!target.safetyNote || hit.safetyNote.length > (target.safetyNote || '').length)) {
                        payload.safetyNote = hit.safetyNote;
                      }
                      if (hit.origin && (!target.origin || target.origin.length < hit.origin.length)) {
                        payload.origin = hit.origin;
                      }
                      if (hit.packCount && !target.packCount) payload.packCount = hit.packCount;
                      // تصویر: اگر محصول تصویر ندارد، از رقیب استخراج و اضافه شود
                      const needsImage =
                        !target.imageUrl ||
                        !String(target.imageUrl).trim() ||
                        !(target.gallery && target.gallery.length > 0);
                      if (needsImage) {
                        const img = await resolveCompetitorImage(hit);
                        if (img) {
                          payload.imageUrl = img;
                          if (!target.gallery?.length) payload.gallery = [img];
                        }
                      }

                      // ادعاها اطلاعاتی‌اند؛ به انتهای توضیح اضافه می‌شوند بدون حذف
                      if (hit.claims?.length || hit.weightClaims?.length) {
                        const claimLine = [...(hit.claims || []), ...(hit.weightClaims || [])].join(' · ');
                        const base = String(payload.description || target.description || '');
                        if (claimLine && !base.includes(claimLine.slice(0, Math.min(12, claimLine.length)))) {
                          payload.description = `${base}\n\nادعاهای رقیب (اطلاعاتی): ${claimLine}`.trim();
                        }
                      }

                      if (Object.keys(payload).length === 0) continue;
                      try {
                        await api.updateProduct(hit.matchedProductId, payload as never);
                        n += 1;
                      } catch {
                        /* continue */
                      }
                    }
                    onNotify(
                      n > 0
                        ? `${toPersianDigits(n)} محصول مشابه ارتقا یافت.`
                        : 'موردی برای ارتقا انتخاب نشده بود.'
                    );
                    void onDataChange();
                  }}
                >
                  اعمال ارتقای انتخاب‌شده‌ها
                </button>
                <button
                  type="button"
                  className="px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  onClick={async () => {
                    if (!domainScanResult) return;
                    let n = 0;
                    for (let i = 0; i < domainScanResult.products.length; i++) {
                      if (!selectedScanAdds[i]) continue;
                      const hit = domainScanResult.products[i];
                      const name = hit.name.trim();
                      if (!name) continue;
                      if (products.some((pr) => pr.name.trim() === name)) continue;
                      try {
                        // همیشه سعی کن تصویر محصول جدید را از اسکن یا URL صفحه بگیری
                        const importedImage = await resolveCompetitorImage(hit);
                        await api.createProduct({
                          name,
                          category: 'slim',
                          shortDescription: hit.shortDescription || name,
                          description:
                            hit.description ||
                            [
                              hit.shortDescription,
                              ...(hit.benefits || []),
                              ...(hit.claims || []),
                              ...(hit.weightClaims || []),
                            ]
                              .filter(Boolean)
                              .join('\n'),
                          price: hit.price && hit.price > 50_000 ? hit.price : 500_000,
                          compareAtPrice: hit.compareAtPrice,
                          stock: 10,
                          inStock: true,
                          published: false,
                          featured: false,
                          origin: hit.origin,
                          packCount: hit.packCount,
                          imageUrl: importedImage,
                          gallery: importedImage ? [importedImage] : undefined,
                          benefits: hit.benefits || [],
                          ingredients: hit.ingredients || [],
                          usage: hit.usage || 'طبق دستور روی بسته‌بندی یا پس از مشاوره مصرف شود.',
                          safetyNote: 'قبل از مصرف با پزشک یا مشاور مشورت کنید.',
                          vesselTheme: 'emerald-bottle',
                          sku: `CMP-${Date.now().toString(36)}-${i}`,
                        } as never);
                        n += 1;
                      } catch {
                        /* continue */
                      }
                    }
                    onNotify(
                      n > 0
                        ? `${toPersianDigits(n)} محصول جدید به‌صورت پیش‌نویس اضافه شد.`
                        : 'محصول جدیدی انتخاب نشده بود.'
                    );
                    void onDataChange();
                  }}
                >
                  افزودن محصولات تأییدشده (پیش‌نویس)
                </button>
              </div>
            </div>
          )}
        </div>

<div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-3">
          <h2 className="text-sm font-bold text-[var(--color-ink)]">پیشنهاد افزودن به سبد (شکاف بازار)</h2>
          <p className="text-[11px] text-[var(--color-ink-muted)]">بر اساس پوشش دسته‌ها و کلمات کلیدی محصولات فعلی — موارد موجود در کاتالوگ حذف شده‌اند.</p>
          {catalogGapSuggestions.length === 0 ? (
            <p className="text-xs text-[var(--color-ink-muted)]">شکاف واضحی نسبت به پیشنهادهای پایه یافت نشد.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {catalogGapSuggestions.map((g) => (
                <div key={g.id} className="p-3 rounded-xl border border-[var(--color-line)] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--color-ink)]">{g.title}</p>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                      g.priority === 'high'
                        ? 'bg-[var(--color-surface-muted)] text-[var(--color-berry)]'
                        : g.priority === 'medium'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-[var(--color-surface-muted)] text-[var(--color-ink-muted)]'
                    }`}>
                      {g.priority === 'high' ? 'اولویت بالا' : g.priority === 'medium' ? 'متوسط' : 'پایین'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-ink-muted)] leading-relaxed">{g.reason}</p>
                  <p className="text-[11px] font-semibold text-[var(--color-berry)]">
                    بازه پیشنهادی: {formatBandRange(g.band)}
                  </p>
                  <p className="text-[10px] text-[var(--color-ink-subtle)]">{g.band.note}</p>
                </div>
              ))}
            </div>
          )}
        </div>


        </div>
      )}

      {/* TAB 5: ARTICLES & SEO */}
      {tab === 'articles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setArtSaving(true);
              try {
                const payload = {
                  title: artTitle,
                  category: artCategory,
                  readTime: artReadTime,
                  excerpt: artExcerpt,
                  content: artContent.split(/\n+/).map((s) => s.trim()).filter(Boolean),
                  seoMeta: artSeo,
                  imageUrl: artImageUrl || undefined,
                };
                if (editingArticle) {
                  await api.updateArticle(editingArticle.id, payload);
                  onNotify('مقاله به‌روزرسانی شد.');
                } else {
                  await api.createArticle(payload);
                  onNotify('مقاله منتشر شد.');
                }
                resetArticleForm();
                await onDataChange();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'ذخیره مقاله ناموفق بود.');
              } finally {
                setArtSaving(false);
              }
            }}
            className="lg:col-span-6 p-6 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-bold">{editingArticle ? 'ویرایش مقاله' : 'انتشار مقاله سئو'}</h2>
              <div className="flex gap-3 text-xs text-[var(--color-berry)] items-center">
                {editingArticle ? (
                  <button type="button" onClick={resetArticleForm} className="text-[var(--color-ink-muted)] hover:underline cursor-pointer">
                    انصراف از ویرایش
                  </button>
                ) : null}
                <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="hover:underline">sitemap.xml</a>
                <a href="/robots.txt" target="_blank" rel="noreferrer" className="hover:underline">robots.txt</a>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                value={artTopic}
                onChange={(e) => setArtTopic(e.target.value)}
                placeholder="موضوع مقاله برای نگارش هوشمند..."
                className="flex-1 px-3 py-2 text-xs rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
              />
              <button
                type="button"
                disabled={artAiLoading}
                onClick={async () => {
                  if (artTopic.trim().length < 3) {
                    onNotify('ابتدا موضوع مقاله را وارد کنید (حداقل ۳ حرف).');
                    return;
                  }
                  setArtAiLoading(true);
                  try {
                    const draft = await api.generateArticleDraft(artTopic.trim());
                    setArtTitle(draft.title);
                    setArtCategory(draft.category);
                    setArtReadTime(draft.readTime);
                    setArtExcerpt(draft.excerpt);
                    setArtContent(draft.content.join('\n\n'));
                    setArtSeo(draft.seoMeta);
                    onNotify('پیش‌نویس مقاله هوشمند آماده شد.');
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا در تولید مقاله هوشمند.');
                  } finally {
                    setArtAiLoading(false);
                  }
                }}
                className="px-3 py-2 rounded bg-[var(--color-berry)] disabled:opacity-60 text-white text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {artAiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{artAiLoading ? 'در حال تولید...' : 'تولید هوشمند'}</span>
              </button>
              <button
                type="button"
                disabled={artTopicsLoading}
                onClick={async () => {
                  setArtTopicsLoading(true);
                  try {
                    const res = await api.suggestArticleTopics(artTopic.trim());
                    setArtTopicSuggestions(res.topics || []);
                    onNotify('موضوع‌های پیشنهادی آماده شد.');
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'خطا در پیشنهاد موضوع');
                  } finally {
                    setArtTopicsLoading(false);
                  }
                }}
                className="px-3 py-2 rounded border border-[var(--color-berry)] text-[var(--color-berry)] disabled:opacity-60 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {artTopicsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>پیشنهاد موضوع</span>
              </button>
            </div>
            {artTopicSuggestions.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {artTopicSuggestions.map((tp, i) => (
                  <button
                    key={`${tp.title}-${i}`}
                    type="button"
                    onClick={() => {
                      setArtTopic(tp.title);
                      setArtTitle(tp.title);
                      setArtCategory(tp.category || artCategory);
                      onNotify(`موضوع انتخاب شد: ${tp.angle}`);
                    }}
                    className="w-full text-right p-2 rounded-lg border border-[var(--color-line)] hover:border-[var(--color-berry)] text-xs cursor-pointer"
                  >
                    <p className="font-semibold">{tp.title}</p>
                    <p className="text-[var(--color-ink-subtle)]">{tp.category} · {tp.angle}</p>
                  </button>
                ))}
              </div>
            )}
            <input required value={artTitle} onChange={(e) => setArtTitle(e.target.value)} placeholder="عنوان" className="w-full px-3 py-2 text-sm rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input value={artCategory} onChange={(e) => setArtCategory(e.target.value)} placeholder="دسته‌بندی (مثلاً راهنمای خرید)" className="w-full px-3 py-2 text-xs rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
              <input value={artReadTime} onChange={(e) => setArtReadTime(e.target.value)} placeholder="زمان مطالعه" className="w-full px-3 py-2 text-xs rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            </div>
            <textarea required rows={2} value={artExcerpt} onChange={(e) => setArtExcerpt(e.target.value)} placeholder="چکیده" className="w-full px-3 py-2 text-xs rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            <textarea required rows={5} value={artContent} onChange={(e) => setArtContent(e.target.value)} placeholder="متن مقاله" className="w-full px-3 py-2 text-xs rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            <textarea rows={2} value={artSeo} onChange={(e) => setArtSeo(e.target.value)} placeholder="متای سئو (توضیح کوتاه برای گوگل)" className="w-full px-3 py-2 text-xs rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--color-ink-muted)]">تصویر شاخص مقاله</label>
              <p className="text-[10px] text-[var(--color-ink-subtle)]">ابعاد توصیه‌شده: {toPersianDigits(IMAGE_SPECS.articleCover.maxWidth)}×{toPersianDigits(IMAGE_SPECS.articleCover.maxHeight)} (۱۶:۹) — آپلود خودکار WebP می‌شود</p>
              <div className="flex items-center gap-3 flex-wrap">
                <label className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded border border-dashed border-[var(--color-line)] bg-[var(--color-surface-muted)] text-xs cursor-pointer hover:border-[var(--color-berry)] transition-colors">
                  {artUploadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  <span>{artUploadingImage ? 'در حال آپلود...' : 'انتخاب تصویر'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={artUploadingImage}
                    onChange={(e) => {
                      void handleArticleImageUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={artImageAiLoading || artTitle.trim().length < 3}
                  onClick={async () => {
                    setArtImageAiLoading(true);
                    try {
                      const res = await api.generateArticleImage({
                        title: artTitle.trim(),
                        excerpt: artExcerpt.trim(),
                      });
                      if (res.url) {
                        setArtImageUrl(res.url);
                        onNotify(res.note || 'تصویر AI ذخیره شد.');
                      } else if (res.dataUrl) {
                        const up = await api.uploadImage(res.dataUrl);
                        setArtImageUrl(up.url);
                        onNotify(res.note || 'تصویر AI آپلود شد.');
                      } else {
                        onNotify(res.note || 'تصویر ساخته نشد؛ پرامپت در کنسول موجود است.');
                        console.info('AI image prompt:', res.prompt);
                      }
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'خطا در ساخت تصویر AI');
                    } finally {
                      setArtImageAiLoading(false);
                    }
                  }}
                  className="px-3 py-2.5 rounded border border-[var(--color-berry)] text-[var(--color-berry)] text-xs font-semibold disabled:opacity-50 cursor-pointer inline-flex items-center gap-1"
                >
                  {artImageAiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  ساخت تصویر با AI
                </button>
                {artImageUrl ? (
                  <button type="button" onClick={() => setArtImageUrl('')} className="p-2 text-[var(--color-danger)] hover:bg-[var(--color-surface-muted)] dark:hover:bg-[var(--color-surface-muted)] rounded cursor-pointer" title="حذف تصویر">
                    <X className="w-4 h-4" />
                  </button>
                ) : null}
              </div>
              {artImageUrl ? (
                <div className="relative w-full h-32 rounded-lg overflow-hidden border border-[var(--color-line)] bg-white">
                  <img src={artImageUrl} alt="پیش‌نمایش تصویر مقاله" className="w-full h-full object-cover" />
                </div>
              ) : null}
            </div>
            <button type="submit" disabled={artSaving || artUploadingImage} className="w-full py-2.5 rounded bg-[var(--color-berry)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60">
              {editingArticle ? 'ذخیره تغییرات مقاله' : 'انتشار مقاله'}
            </button>
          </form>

          <div className="lg:col-span-6 space-y-2.5">
            {articles.map((art) => (
              <div key={art.id} className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {art.imageUrl ? (
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-[var(--color-line)] shrink-0 bg-white">
                      <img src={art.imageUrl} alt={art.title} className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-lg border border-dashed border-[var(--color-line)] shrink-0 bg-[var(--color-surface-muted)]" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs text-[var(--color-ink-subtle)]">{art.category}</p>
                    <p className="text-sm font-bold truncate">{art.title}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadArticleIntoForm(art)}
                    className="p-2 text-[var(--color-berry)] cursor-pointer"
                    title="ویرایش"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.deleteArticle(art.id);
                        if (editingArticle?.id === art.id) resetArticleForm();
                        await onDataChange();
                      } catch (err) {
                        onNotify(err instanceof Error ? err.message : 'حذف مقاله ناموفق بود.');
                      }
                    }}
                    className="p-2 text-[var(--color-danger)] cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: SETTINGS, BACKUP & HEALTH */}
      {tab === 'referral' && (
        <AdminReferralPanel />
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSettingsSaving(true);
              try {
                const updated = await api.updateSettings({
                  ...setDraft,
                  telegramBotToken: botTokenDraft || undefined,
                  telegramChatId: chatIdDraft || undefined,
                });
                setSetDraft(updated);
                setBotTokenDraft('');
                await Promise.all([onDataChange(), loadAdminData()]);
                onNotify('تنظیمات سایت و نوار اعلان ذخیره شد.');
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات.');
              } finally {
                setSettingsSaving(false);
              }
            }}
            className="lg:col-span-7 p-6 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-4 text-xs"
          >
            <h2 className="text-sm font-bold">تنظیمات سایت، تخفیف سراسری، سئو و اعلان تلگرام</h2>

            <div className="p-4 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-line)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 font-semibold text-[var(--color-ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(setDraft.announcementEnabled)}
                    onChange={(e) => setSetDraft({ ...setDraft, announcementEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[var(--color-berry)]"
                  />
                  <span>نمایش نوار اعلان تخفیف در بالای سایت</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const pct = Math.max(0, Math.min(80, Math.round(Number(setDraft.globalDiscount) || 0)));
                    const threshold = Math.max(0, Math.round(Number(setDraft.freeShippingThreshold) || 0));
                    const parts: string[] = [];
                    if (pct > 0) parts.push(`تخفیف سراسری ${toPersianDigits(pct)}٪ روی تمامی محصولات`);
                    if (threshold > 0) {
                      parts.push(`ارسال رایگان سفارش‌های بالای ${formatToman(threshold)}`);
                    } else {
                      parts.push('ارسال رایگان به سراسر کشور');
                    }
                    setSetDraft({ ...setDraft, announcementText: parts.join(' · ') });
                    onNotify('عنوان نوار اعلان از روی تخفیف سراسری و سقف ارسال رایگان تنظیم شد.');
                  }}
                  className="text-[11px] font-semibold text-[var(--color-berry)] hover:underline cursor-pointer"
                >
                  همگام‌سازی خودکار عنوان با تخفیف
                </button>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[var(--color-ink-muted)] block">عنوان نوار اعلان (متصل به تخفیف سراسری)</label>
                <input
                  value={setDraft.announcementText}
                  onChange={(e) => setSetDraft({ ...setDraft, announcementText: e.target.value })}
                  placeholder="متن نوار اعلان"
                  className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--color-ink-muted)] block">درصد تخفیف سراسری (٪)</label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={setDraft.globalDiscount ?? 0}
                    onChange={(e) => setSetDraft({ ...setDraft, globalDiscount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface)] tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--color-ink-muted)] block">سقف ارسال رایگان (تومان)</label>
                  <input
                    type="number"
                    min={0}
                    value={setDraft.freeShippingThreshold}
                    onChange={(e) => setSetDraft({ ...setDraft, freeShippingThreshold: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface)] tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[var(--color-ink-muted)] block">هزینه ارسال عادی (تومان)</label>
                  <input
                    type="number"
                    min={0}
                    value={setDraft.shippingFee}
                    onChange={(e) => setSetDraft({ ...setDraft, shippingFee: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface)] tabular-nums"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[var(--color-ink-subtle)]">
                با تغییر درصد تخفیف سراسری و ذخیره، قیمت تمامی محصولات و عنوان نوار اعلان به‌صورت خودکار به‌روزرسانی می‌شوند.
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-[var(--color-ink-muted)] block">تیتر اصلی بنر فروشگاه</label>
              <input value={setDraft.heroTitle} onChange={(e) => setSetDraft({ ...setDraft, heroTitle: e.target.value })} placeholder="تیتر اصلی" className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input dir="ltr" value={setDraft.gscVerification || ''} onChange={(e) => setSetDraft({ ...setDraft, gscVerification: e.target.value })} placeholder="Google Search Console Code" className="px-3 py-2 font-mono rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-left" />
              <input dir="ltr" value={setDraft.gaMeasurementId || ''} onChange={(e) => setSetDraft({ ...setDraft, gaMeasurementId: e.target.value })} placeholder="GA4 Measurement ID" className="px-3 py-2 font-mono rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-left" />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--color-line)]">
              <input dir="ltr" type="password" value={botTokenDraft} onChange={(e) => setBotTokenDraft(e.target.value)} placeholder="Telegram Bot Token (اختیاری)" className="px-3 py-2 font-mono rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-left" />
              <input dir="ltr" value={chatIdDraft} onChange={(e) => setChatIdDraft(e.target.value)} placeholder="Telegram Admin Chat ID" className="px-3 py-2 font-mono rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-left" />
            </div>
            <button type="submit" disabled={settingsSaving} className="px-5 py-2.5 rounded bg-[var(--color-berry)] disabled:opacity-60 text-white font-semibold cursor-pointer">
              {settingsSaving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
            </button>
          </form>

          <div className="lg:col-span-5 space-y-5 text-xs">
            {/* Backup & Restore */}
            <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-3">
              <h2 className="text-sm font-bold">پشتیبان‌گیری و سلامت سیستم</h2>
              {health && (
                <div className="grid grid-cols-2 gap-2 text-[var(--color-ink-muted)] tabular-nums">
                  <span>حجم دیتابیس: {toPersianDigits(Math.round(health.storeSizeBytes / 1024))} KB</span>
                  <span>تصاویر آپلودی: {toPersianDigits(health.uploadsCount)}</span>
                  <span>مقالات: {toPersianDigits(health.articlesCount)}</span>
                  <span>سفارش‌ها: {toPersianDigits(health.ordersCount)}</span>
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    void downloadAuthedFile('/api/admin/backup', 'barbibash-backup.json').catch(
                      (err) => onNotify(err instanceof Error ? err.message : 'دانلود بکاپ ناموفق بود.')
                    )
                  }
                  className="px-4 py-2 rounded-lg bg-[var(--color-berry)] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>دانلود بکاپ کامل JSON</span>
                </button>
                <label className="px-4 py-2 rounded-lg border border-[var(--color-line)] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>بازیابی بکاپ</span>
                  <input type="file" accept="application/json" className="hidden" onChange={handleRestoreBackup} />
                </label>
              </div>
            </div>

            {/* Password change */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPwdMsg(null);
                try {
                  await api.changeAdminPassword(currentPwd, newPwd);
                  setCurrentPwd('');
                  setNewPwd('');
                  setPwdMsg('رمز عبور تغییر یافت.');
                } catch (err) {
                  setPwdMsg(err instanceof Error ? err.message : 'خطا.');
                }
              }}
              className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-line)] space-y-2.5"
            >
              <h2 className="text-sm font-bold">تغییر رمز عبور مدیریت</h2>
              <input required type="password" dir="ltr" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} placeholder="رمز فعلی" className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-left" />
              <input required type="password" dir="ltr" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="رمز جدید" className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] text-left" />
              {pwdMsg && <p className="text-[var(--color-berry)]">{pwdMsg}</p>}
              <button type="submit" className="w-full py-2 rounded border border-[var(--color-ink)] dark:border-[var(--color-ink-subtle)] font-semibold cursor-pointer">
                به‌روزرسانی رمز
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PRODUCT ADD / EDIT MODAL */}
      
      {cardPreviewProduct && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4" onClick={() => setCardPreviewProduct(null)}>
          <div className="bg-[var(--color-surface)] rounded-2xl border border-[var(--color-line)] p-4 space-y-3 max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold">پیش‌نمایش کارت محصول</p>
              <div className="flex gap-1">
                <button type="button" onClick={() => setCardPreviewMode('mobile')} className={`px-2 py-1 text-[11px] rounded cursor-pointer ${cardPreviewMode === 'mobile' ? 'bg-[var(--color-berry)] text-white' : 'border border-[var(--color-line)]'}`}>موبایل</button>
                <button type="button" onClick={() => setCardPreviewMode('desktop')} className={`px-2 py-1 text-[11px] rounded cursor-pointer ${cardPreviewMode === 'desktop' ? 'bg-[var(--color-berry)] text-white' : 'border border-[var(--color-line)]'}`}>دسکتاپ</button>
                <button type="button" onClick={() => setCardPreviewProduct(null)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className={`mx-auto border border-[var(--color-line)] rounded-xl overflow-hidden bg-[var(--color-surface-muted)] ${cardPreviewMode === 'mobile' ? 'w-[280px]' : 'w-full max-w-md'}`}>
              <div className={cardPreviewMode === 'mobile' ? 'h-40' : 'h-52'}>
                <StudioVessel theme={cardPreviewProduct.vesselTheme} imageUrl={cardPreviewProduct.imageUrl} alt={cardPreviewProduct.name} sku={cardPreviewProduct.sku} loading="eager" />
              </div>
              <div className="p-3 space-y-1">
                <p className="text-sm font-bold text-[var(--color-ink)]">{cardPreviewProduct.name}</p>
                <p className="text-xs text-[var(--color-ink-muted)] line-clamp-2">{cardPreviewProduct.shortDescription}</p>
                <p className="text-sm font-bold text-[var(--color-berry)]">{formatToman(cardPreviewProduct.price)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-6 animate-fade-in"
          onClick={() => setProductModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-[var(--color-surface)] rounded-xl border border-[var(--color-line)] shadow-2xl p-6 sm:p-8 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
              <h2 className="text-base font-bold">{editingProduct ? 'ویرایش محصول' : 'افزودن محصول جدید'}</h2>
              <button type="button" onClick={() => setProductModalOpen(false)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="نام محصول *" className="sm:col-span-2 px-3 py-2 text-sm rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
              <select value={formCategory} onChange={(e) => setFormCategory(e.target.value as CategoryId)} className="px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.shortLabel}</option>)}
              </select>
            </div>

            {/* Dedicated Pricing & Special Discount Block */}
            <div className="p-4 rounded-xl bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-elevated)] border border-[var(--color-line)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--color-ink)]">
                  قیمت‌گذاری و میزان تخفیف ویژه این محصول
                </p>
                {Number(formComparePrice) > Number(formPrice) && Number(formPrice) > 0 && (
                  <span className="text-[11px] font-semibold text-[var(--color-berry)] dark:text-[var(--color-berry)] tabular-nums">
                    مبلغ تخفیف: {formatToman(Number(formComparePrice) - Number(formPrice))}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--color-ink-muted)] dark:text-[var(--color-line)] block">قیمت اصلی (قبل از تخفیف)</span>
                  <input
                    type="number"
                    min={0}
                    value={formComparePrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormComparePrice(val);
                      const base = Number(val) || 0;
                      const pct = Number(formDiscountPercent) || 0;
                      if (base > 0 && pct > 0 && pct <= 90) {
                        setFormPrice(String(Math.round(base * (1 - pct / 100))));
                      } else if (base > 0 && Number(formPrice) > 0 && base > Number(formPrice)) {
                        setFormDiscountPercent(String(Math.round(((base - Number(formPrice)) / base) * 100)));
                      } else {
                        setFormDiscountPercent('');
                      }
                    }}
                    placeholder="مثلاً: 2000000"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] tabular-nums"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--color-berry)] dark:text-[var(--color-berry)] block">درصد تخفیف ویژه (٪)</span>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={formDiscountPercent}
                    onChange={(e) => handleModalDiscountPercentChange(e.target.value)}
                    placeholder="مثلاً: 15"
                    className="w-full px-3 py-2 rounded-lg border-2 border-[var(--color-champagne)] dark:border-[var(--color-berry-hover)] focus:border-[var(--color-berry)] bg-[var(--color-surface)] font-semibold tabular-nums"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--color-ink-muted)] dark:text-[var(--color-line)] block">قیمت فروش نهایی *</span>
                  <input
                    required
                    type="number"
                    min={0}
                    value={formPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormPrice(val);
                      const base = Number(formComparePrice) || 0;
                      const sale = Number(val) || 0;
                      if (base > sale && sale > 0) {
                        setFormDiscountPercent(String(Math.round(((base - sale) / base) * 100)));
                      } else {
                        setFormDiscountPercent('');
                      }
                    }}
                    placeholder="قیمت فروش (تومان)"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] font-bold tabular-nums"
                  />
                </label>
              </div>
              <p className="text-[11px] text-[var(--color-ink-subtle)]">
                با وارد کردن «درصد تخفیف ویژه»، قیمت فروش نهایی به‌صورت خودکار محاسبه و برچسب «تخفیف ویژه» تیک می‌خورد. برای تخفیف همزمان کل فروشگاه از کادر «تخفیف سراسری» در نوار بالای لیست محصولات استفاده کنید.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input required type="number" value={formStock} onChange={(e) => setFormStock(e.target.value)} placeholder="موجودی *" className="px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] tabular-nums" />
              <input dir="ltr" value={formSku} onChange={(e) => setFormSku(e.target.value)} placeholder="SKU" className="px-3 py-2 font-mono rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)] text-left" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={formOrigin} onChange={(e) => setFormOrigin(e.target.value)} placeholder="کشور سازنده" className="px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
              <input value={formPackCount} onChange={(e) => setFormPackCount(e.target.value)} placeholder="تعداد / حجم" className="px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            </div>

            {/* Variants editor (e.g. 30-count / 60-count options) */}
            <div className="p-3.5 rounded-xl bg-[var(--color-surface-muted)] border border-[var(--color-line)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-[var(--color-ink)]">
                  تنوع‌ها و بسته‌بندی‌ها (مثل ۳۰ عددی، ۶۰ عددی، پاکتی)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setFormVariants((prev) => [
                      ...prev,
                      {
                        id: `var-${Date.now()}-${prev.length}`,
                        label: '',
                        price: Number(formPrice) || 0,
                      },
                    ])
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--color-berry)] text-[var(--color-berry)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>افزودن تنوع</span>
                </button>
              </div>
              {formVariants.length === 0 ? (
                <p className="text-[11px] text-[var(--color-ink-subtle)]">
                  می‌توانید چند محصول را از جدول اصلی تیک بزنید و با «ادغام محصولات انتخابی» تبدیل به تنوع کنید، یا همین‌جا تنوع دستی اضافه نمایید.
                </p>
              ) : (
                <div className="space-y-2">
                  {formVariants.map((variant, idx) => (
                    <div key={variant.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={variant.label}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((v, i) => (i === idx ? { ...v, label: e.target.value } : v))
                          )
                        }
                        placeholder="مثلاً: ۶۰ عددی"
                        className="col-span-5 px-2.5 py-1.5 rounded border border-[var(--color-line)] bg-[var(--color-surface)]"
                      />
                      <input
                        type="number"
                        value={variant.price}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((v, i) => (i === idx ? { ...v, price: Number(e.target.value) } : v))
                          )
                        }
                        placeholder="قیمت فروش"
                        className="col-span-3 px-2.5 py-1.5 rounded border border-[var(--color-line)] bg-[var(--color-surface)] tabular-nums"
                      />
                      <input
                        type="number"
                        value={variant.compareAtPrice ?? ''}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx
                                ? { ...v, compareAtPrice: e.target.value ? Number(e.target.value) : undefined }
                                : v
                            )
                          )
                        }
                        placeholder="قیمت قبل"
                        className="col-span-3 px-2.5 py-1.5 rounded border border-[var(--color-line)] bg-[var(--color-surface)] tabular-nums"
                      />
                      <button
                        type="button"
                        aria-label="حذف تنوع"
                        onClick={() => setFormVariants((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 flex items-center justify-center p-1.5 text-[var(--color-danger)] hover:bg-[var(--color-surface-muted)] rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Multi-tag checkbox selector */}
            <div className="p-3.5 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-line)] space-y-2">
              <p className="text-[11px] font-semibold text-[var(--color-ink-muted)]">
                برچسب‌های محصول (روی تصویر محصول نمایش داده می‌شوند):
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {PRODUCT_TAGS.map((tagName) => {
                  const checked = formTags.includes(tagName);
                  return (
                    <label key={tagName} className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setFormTags((prev) =>
                            checked ? prev.filter((t) => t !== tagName) : [...prev, tagName]
                          )
                        }
                        className="w-4 h-4 accent-[var(--color-berry)] rounded cursor-pointer"
                      />
                      <span className={checked ? 'font-semibold text-[var(--color-berry)]' : 'text-[var(--color-ink-muted)] dark:text-[var(--color-ink-subtle)]'}>
                        {tagName}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Multi-image gallery upload + primary + crop */}
            <div className="p-3.5 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-line)] space-y-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <label className="px-3 py-1.5 rounded bg-[var(--color-surface)] border border-[var(--color-ink-subtle)] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  {uploadingImage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>آپلود چند تصویر (گالری)</span>
                  <input type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void handleMultiImageUpload(e.target.files)} />
                </label>
                <select value={formVessel} onChange={(e) => setFormVessel(e.target.value as VesselTheme)} className="px-2.5 py-1.5 rounded border border-[var(--color-line)] bg-[var(--color-surface)]">
                  {VESSEL_OPTIONS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                </select>
              </div>
              <p className="text-[10px] text-[var(--color-ink-subtle)] leading-relaxed">
                تصویر دارای نشان «کاتالوگ» در کارت محصول و لیست فروشگاه نمایش داده می‌شود. با ستاره، تصویر پیش‌فرض را انتخاب کنید؛ با آیکون کراپ، برش ساده بزنید.
              </p>
              {formGallery.length > 0 && (
                <div className="flex flex-wrap gap-2.5">
                  {formGallery.map((img, i) => {
                    const isPrimary = i === formPrimaryIndex;
                    return (
                      <div
                        key={`${img}-${i}`}
                        className={`relative w-[4.75rem] rounded-lg overflow-hidden border-2 bg-[var(--color-surface)] ${
                          isPrimary ? 'border-[var(--color-berry)] shadow-sm shadow-[var(--color-berry)]/25' : 'border-[var(--color-ink-subtle)] dark:border-[var(--color-line)]'
                        }`}
                      >
                        <div className="w-full h-16">
                          <img src={img} alt="" className="w-full h-full object-cover" />
                        </div>
                        {isPrimary && (
                          <span className="absolute top-0 right-0 text-[9px] font-bold bg-[var(--color-berry)] text-white px-1 py-0.5 rounded-bl">
                            کاتالوگ
                          </span>
                        )}
                        <div className="flex items-center justify-between gap-0.5 p-0.5 bg-[var(--color-surface-muted)]/95 dark:bg-[var(--color-surface)]/95">
                          <button
                            type="button"
                            title="تصویر پیش‌فرض کاتالوگ"
                            onClick={() => setFormPrimaryIndex(i)}
                            className={`p-1 rounded cursor-pointer ${isPrimary ? 'text-[var(--color-berry)]' : 'text-[var(--color-ink-subtle)] hover:text-[var(--color-berry)]'}`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isPrimary ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            title="کراپ تصویر"
                            onClick={() => setCropTarget({ index: i, src: img })}
                            className="p-1 rounded text-[var(--color-ink-muted)] hover:text-[var(--color-berry)] cursor-pointer"
                          >
                            <Crop className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="حذف"
                            onClick={() => {
                              setFormGallery((prev) => {
                                const next = prev.filter((_, idx) => idx !== i);
                                setFormPrimaryIndex((pri) => {
                                  if (next.length === 0) return 0;
                                  if (i < pri) return pri - 1;
                                  if (i === pri) return Math.min(pri, next.length - 1);
                                  return pri;
                                });
                                return next;
                              });
                            }}
                            className="p-1 rounded text-[var(--color-danger)] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  value={formKeywords}
                  onChange={(e) => setFormKeywords(e.target.value)}
                  placeholder="کلمات کلیدی سئو (با ویرگول جدا کنید، مثلاً: خرید دیاموند، کنترل اشتها، اصل)"
                  className="flex-1 px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
                />
                <button
                  type="button"
                  disabled={aiCopyLoading}
                  onClick={async () => {
                    if (formName.trim().length < 2) {
                      const msg = 'ابتدا نام محصول را وارد کنید تا توضیحات هوشمند تولید شود.';
                      setFormError(msg);
                      onNotify(msg);
                      return;
                    }
                    setAiCopyLoading(true);
                    setFormError(null);
                    try {
                      const draft = await api.generateProductCopy({
                        name: formName.trim(),
                        category: formCategory,
                        keywords: formKeywords.trim(),
                        origin: formOrigin.trim() || undefined,
                        packCount: formPackCount.trim() || undefined,
                      });
                      setFormShortDesc(draft.shortDescription || '');
                      setFormDesc(draft.description || '');
                      setFormBenefits(Array.isArray(draft.benefits) ? draft.benefits.join('\n') : '');
                      setFormUsage(draft.usage || '');
                      setFormSeoMeta(draft.seoMeta || '');
                      if (Array.isArray(draft.keywords) && draft.keywords.length > 0) {
                        setFormKeywords(draft.keywords.join('، '));
                      }
                      onNotify('توضیحات، مزایا، نحوه مصرف، متای سئو و کلمات کلیدی به‌صورت هوشمند تولید شدند.');
                    } catch (err) {
                      const msg = err instanceof Error ? err.message : 'خطا در تولید هوشمند توضیحات محصول.';
                      setFormError(msg);
                      onNotify(msg);
                    } finally {
                      setAiCopyLoading(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] disabled:opacity-60 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {aiCopyLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{aiCopyLoading ? 'در حال تولید...' : 'تولید هوشمند'}</span>
                </button>
              </div>
              <p className="text-[11px] text-[var(--color-ink-subtle)]">
                با وارد کردن نام محصول، خلاصه، توضیحات کامل، ۵ مزیت، نحوه مصرف، متای سئو و کلمات کلیدی سئو به‌صورت خودکار تولید و ذخیره می‌شوند.
              </p>
            </div>

            <input value={formShortDesc} onChange={(e) => setFormShortDesc(e.target.value)} placeholder="خلاصه کوتاه (۹۰ تا ۱۲۵ کاراکتر)" className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            <textarea rows={4} value={formDesc} onChange={(e) => setFormDesc(e.target.value)} placeholder="توضیحات کامل محصول" className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea rows={3} value={formBenefits} onChange={(e) => setFormBenefits(e.target.value)} placeholder="مزایا (هر مورد یک خط)" className="px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
              <textarea rows={3} value={formIngredients} onChange={(e) => setFormIngredients(e.target.value)} placeholder="ترکیبات (جدا شده با ویرگول)" className="px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea rows={2} value={formUsage} onChange={(e) => setFormUsage(e.target.value)} placeholder="نحوه مصرف" className="px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
              <textarea rows={2} value={formSafety} onChange={(e) => setFormSafety(e.target.value)} placeholder="نکات ایمنی و منع مصرف" className="px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--color-ink-muted)]">
                <label>توضیحات متای سئو (Meta Description)</label>
                <span className={`tabular-nums ${formSeoMeta.length >= 120 && formSeoMeta.length <= 165 ? 'text-[var(--color-berry)]' : 'text-[var(--color-ink-subtle)]'}`}>
                  {toPersianDigits(formSeoMeta.length)} کاراکتر (مناسب: ۱۲۰ تا ۱۶۰)
                </span>
              </div>
              <textarea
                rows={2}
                value={formSeoMeta}
                onChange={(e) => setFormSeoMeta(e.target.value)}
                placeholder="متای سئو برای نمایش در نتایج گوگل..."
                className="w-full px-3 py-2 rounded border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={formFeatured} onChange={(e) => setFormFeatured(e.target.checked)} className="w-4 h-4 accent-[var(--color-berry)]" />
                <span>محصول ویژه (نمایش در اولویت کاتالوگ)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={formPublished} onChange={(e) => setFormPublished(e.target.checked)} className="w-4 h-4 accent-[var(--color-berry)]" />
                <span>منتشرشده روی سایت (در صورت خاموش بودن پیش‌نویس می‌ماند)</span>
              </label>
            </div>
            {formError && <p className="text-[var(--color-danger)] font-medium">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-line)]">
              <button type="button" onClick={() => setProductModalOpen(false)} className="px-4 py-2 rounded border cursor-pointer">لغو</button>
              <button type="submit" disabled={formSaving} className="px-5 py-2 rounded bg-[var(--color-berry)] disabled:opacity-60 text-white font-semibold cursor-pointer">
                {formSaving ? 'در حال ذخیره...' : 'ذخیره محصول'}
              </button>
            </div>
          </form>
        </div>
      )}

      {cropTarget && (
        <ImageCropModal
          src={cropTarget.src}
          title="کراپ تصویر محصول"
          onClose={() => setCropTarget(null)}
          onApply={async (dataUrl) => {
            const idx = cropTarget.index;
            setUploadingImage(true);
            try {
              const res = await api.uploadImage(dataUrl);
              setFormGallery((prev) => {
                const next = [...prev];
                if (idx >= 0 && idx < next.length) next[idx] = res.url;
                return next;
              });
              setCropTarget(null);
              onNotify('تصویر کراپ و ذخیره شد.');
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'خطا در ذخیره تصویر کراپ‌شده.');
            } finally {
              setUploadingImage(false);
            }
          }}
        />
      )}

      {/* MANUAL PRODUCT MERGE MODAL */}
      {mergeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 animate-fade-in"
          onClick={() => setMergeModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmMerge}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[var(--color-surface)] rounded-2xl border border-[var(--color-line)] shadow-2xl p-6 space-y-5 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
              <div className="flex items-center gap-2">
                <GitMerge className="w-4 h-4 text-[var(--color-berry)]" />
                <h2 className="text-base font-bold text-[var(--color-ink)]">
                  ادغام {toPersianDigits(selectedMergeProducts.length)} محصول انتخاب‌شده
                </h2>
              </div>
              <button type="button" onClick={() => setMergeModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`p-3.5 rounded-xl border cursor-pointer transition-colors space-y-1 ${
                  mergeMode === 'variants'
                    ? 'border-[var(--color-berry)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)]'
                    : 'border-[var(--color-line)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="mergeMode"
                    checked={mergeMode === 'variants'}
                    onChange={() => setMergeMode('variants')}
                    className="accent-[var(--color-berry)]"
                  />
                  <span className="font-bold text-[var(--color-ink)]">تبدیل به تنوع‌های یک محصول</span>
                </div>
                <p className="text-[11px] text-[var(--color-ink-muted)] dark:text-[var(--color-line)] pr-5">
                  مناسب محصولات مثل ۳۰ عددی و ۶۰ عددی؛ مشتری در صفحه محصول گزینه دلخواه را انتخاب می‌کند.
                </p>
              </label>

              <label
                className={`p-3.5 rounded-xl border cursor-pointer transition-colors space-y-1 ${
                  mergeMode === 'highest'
                    ? 'border-[var(--color-berry)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)]'
                    : 'border-[var(--color-line)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="mergeMode"
                    checked={mergeMode === 'highest'}
                    onChange={() => setMergeMode('highest')}
                    className="accent-[var(--color-berry)]"
                  />
                  <span className="font-bold text-[var(--color-ink)]">ادغام تکراری (بالاترین قیمت)</span>
                </div>
                <p className="text-[11px] text-[var(--color-ink-muted)] dark:text-[var(--color-line)] pr-5">
                  مناسب کالاهای کاملاً یکسان؛ یک محصول با بالاترین قیمت باقی می‌ماند.
                </p>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="font-semibold text-[var(--color-ink)]">نام محصول نهایی پس از ادغام</span>
              <input
                required
                value={mergeName}
                onChange={(e) => setMergeName(e.target.value)}
                placeholder="مثلاً: جی سی قرمز (GC)"
                className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-muted)]"
              />
            </label>

            <div className="space-y-2.5">
              <p className="font-semibold text-[var(--color-ink)]">
                {mergeMode === 'variants'
                  ? 'برچسب هر تنوع و انتخاب محصول اصلی (برای تصویر و توضیحات):'
                  : 'انتخاب محصول اصلی (برای تصویر و توضیحات):'}
              </p>
              <div className="divide-y divide-[var(--color-line)] border border-[var(--color-line)] rounded-xl overflow-hidden">
                {selectedMergeProducts.map((p) => (
                  <div key={p.id} className="p-3 bg-[var(--color-surface-muted)] dark:bg-[var(--color-surface-elevated)] flex flex-wrap items-center gap-3">
                    <input
                      type="radio"
                      name="mergePrimary"
                      checked={mergePrimaryId === p.id}
                      onChange={() => setMergePrimaryId(p.id)}
                      aria-label={`انتخاب ${p.name} به عنوان محصول اصلی`}
                      className="accent-[var(--color-berry)] cursor-pointer"
                    />
                    <div className="w-11 h-9 rounded overflow-hidden border border-[var(--color-line)] bg-white shrink-0">
                      <StudioVessel theme={p.vesselTheme} imageUrl={p.imageUrl} alt={p.name} sku={p.sku} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[var(--color-ink)] truncate">{p.name}</p>
                      <p className="text-[11px] text-[var(--color-ink-subtle)] tabular-nums">
                        {formatToman(p.price)} · موجودی: {toPersianDigits(p.stock)}
                      </p>
                    </div>
                    {mergeMode === 'variants' && (
                      <input
                        required
                        value={mergeVariantLabels[p.id] ?? ''}
                        onChange={(e) =>
                          setMergeVariantLabels((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        placeholder="برچسب (مثلاً ۳۰ عددی)"
                        className="w-36 px-2.5 py-1.5 rounded-lg border border-[var(--color-line-strong)] dark:border-[var(--color-line-strong)] bg-[var(--color-surface)] text-xs font-medium"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-line)]">
              <button
                type="button"
                onClick={() => setMergeModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[var(--color-line)] cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={mergeSaving}
                className="px-5 py-2 rounded-lg bg-[var(--color-berry)] hover:bg-[var(--color-berry-hover)] disabled:opacity-60 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {mergeSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitMerge className="w-4 h-4" />}
                <span>{mergeSaving ? 'در حال ادغام...' : 'تایید و ادغام محصولات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
      </div>
    </div>
  );
}

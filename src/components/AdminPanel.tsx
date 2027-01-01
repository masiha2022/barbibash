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
import { AdminOrdersPanel } from './AdminOrdersPanel';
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

import { AdminPanelProvider } from './admin/adminContext';
import { AdminOrdersSection } from './admin/AdminOrdersSection';
import { AdminProductsSection } from './admin/AdminProductsSection';
import { AdminStudioSection } from './admin/AdminStudioSection';
import { AdminSettingsSection } from './admin/AdminSettingsSection';
import { AdminCompetitorsSection } from './admin/AdminCompetitorsSection';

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
  >('orders');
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

  const __adminCtx = {
    hasActiveAdminFilters,
    VESSEL_OPTIONS,
    authChecked,
    setAuthChecked,
    authenticated,
    setAuthenticated,
    loginPassword,
    setLoginPassword,
    loginError,
    setLoginError,
    loginLoading,
    setLoginLoading,
    tab,
    setTab,
    toolsOpen,
    setToolsOpen,
    competitorStep,
    setCompetitorStep,
    orderStatusFilter,
    setOrderStatusFilter,
    receiptPreview,
    setReceiptPreview,
    orders,
    setOrders,
    coupons,
    setCoupons,
    reviews,
    setReviews,
    alerts,
    setAlerts,
    analytics,
    setAnalytics,
    priceLogs,
    setPriceLogs,
    health,
    setHealth,
    editingPriceId,
    setEditingPriceId,
    priceDraft,
    setPriceDraft,
    compareDraft,
    setCompareDraft,
    discountDraft,
    setDiscountDraft,
    stockDraft,
    setStockDraft,
    confirmDeleteId,
    setConfirmDeleteId,
    globalDiscountDraft,
    setGlobalDiscountDraft,
    globalDiscountLoading,
    setGlobalDiscountLoading,
    bulkCat,
    setBulkCat,
    bulkDirection,
    setBulkDirection,
    bulkPercent,
    setBulkPercent,
    mergingDupes,
    setMergingDupes,
    bulkKwLoading,
    setBulkKwLoading,
    updatingTagsId,
    setUpdatingTagsId,
    adminSearch,
    setAdminSearch,
    adminFilterCat,
    setAdminFilterCat,
    adminFilterTag,
    setAdminFilterTag,
    adminFilterStock,
    setAdminFilterStock,
    adminFilterPublished,
    setAdminFilterPublished,
    adminSort,
    setAdminSort,
    selectedMergeIds,
    setSelectedMergeIds,
    mergeModalOpen,
    setMergeModalOpen,
    mergeMode,
    setMergeMode,
    mergePrimaryId,
    setMergePrimaryId,
    mergeName,
    setMergeName,
    mergeVariantLabels,
    setMergeVariantLabels,
    mergeSaving,
    setMergeSaving,
    productModalOpen,
    setProductModalOpen,
    editingProduct,
    setEditingProduct,
    formName,
    setFormName,
    formSku,
    setFormSku,
    formCategory,
    setFormCategory,
    formOrigin,
    setFormOrigin,
    formPackCount,
    setFormPackCount,
    formPrice,
    setFormPrice,
    formComparePrice,
    setFormComparePrice,
    formDiscountPercent,
    setFormDiscountPercent,
    formStock,
    setFormStock,
    formTags,
    setFormTags,
    formVariants,
    setFormVariants,
    formVessel,
    setFormVessel,
    formGallery,
    setFormGallery,
    formPrimaryIndex,
    setFormPrimaryIndex,
    cropTarget,
    setCropTarget,
    formShortDesc,
    setFormShortDesc,
    formDesc,
    setFormDesc,
    formBenefits,
    setFormBenefits,
    formIngredients,
    setFormIngredients,
    formUsage,
    setFormUsage,
    formSafety,
    setFormSafety,
    formSeoMeta,
    setFormSeoMeta,
    formKeywords,
    setFormKeywords,
    formFeatured,
    setFormFeatured,
    formPublished,
    setFormPublished,
    formSaving,
    setFormSaving,
    formError,
    setFormError,
    aiCopyLoading,
    setAiCopyLoading,
    uploadingImage,
    setUploadingImage,
    cpnCode,
    setCpnCode,
    cpnPercent,
    setCpnPercent,
    cpnMaxUses,
    setCpnMaxUses,
    artTopic,
    setArtTopic,
    artTitle,
    setArtTitle,
    artCategory,
    setArtCategory,
    artReadTime,
    setArtReadTime,
    artExcerpt,
    setArtExcerpt,
    artContent,
    setArtContent,
    artSeo,
    setArtSeo,
    artAiLoading,
    setArtAiLoading,
    artSaving,
    setArtSaving,
    artImageUrl,
    setArtImageUrl,
    artUploadingImage,
    setArtUploadingImage,
    editingArticle,
    setEditingArticle,
    artTopicSuggestions,
    setArtTopicSuggestions,
    artTopicsLoading,
    setArtTopicsLoading,
    artImageAiLoading,
    setArtImageAiLoading,
    showImageAudit,
    setShowImageAudit,
    competitorWatchIds,
    setCompetitorWatchIds,
    competitorDomainDraft,
    setCompetitorDomainDraft,
    competitorDomainHint,
    setCompetitorDomainHint,
    domainScanLoading,
    setDomainScanLoading,
    autoFillImagesLoading,
    setAutoFillImagesLoading,
    autoFillImagesReport,
    setAutoFillImagesReport,
    domainScanResult,
    setDomainScanResult,
    domainScanError,
    setDomainScanError,
    selectedScanAdds,
    setSelectedScanAdds,
    selectedScanEnrich,
    setSelectedScanEnrich,
    pendingSources,
    setPendingSources,
    approvedSources,
    setApprovedSources,
    rejectedSources,
    setRejectedSources,
    sourceListsTick,
    setSourceListsTick,
    editingSource,
    setEditingSource,
    uploadWatermark,
    setUploadWatermark,
    lastOptimizePreview,
    setLastOptimizePreview,
    bulkCopyLoading,
    setBulkCopyLoading,
    cardPreviewProduct,
    setCardPreviewProduct,
    cardPreviewMode,
    setCardPreviewMode,
    setDraft,
    setSetDraft,
    botTokenDraft,
    setBotTokenDraft,
    chatIdDraft,
    setChatIdDraft,
    settingsSaving,
    setSettingsSaving,
    currentPwd,
    setCurrentPwd,
    newPwd,
    setNewPwd,
    pwdMsg,
    setPwdMsg,
    resolveCompetitorImage,
    loadAdminData,
    handleLogin,
    handleLogout,
    filteredAdminProducts,
    resetAdminFilters,
    handleModalDiscountPercentChange,
    openNewProductModal,
    openEditProductModal,
    selectedMergeProducts,
    openMergeModal,
    handleConfirmMerge,
    handleMultiImageUpload,
    handleArticleImageUpload,
    resetArticleForm,
    loadArticleIntoForm,
    handleSaveProduct,
    handleRestoreBackup,
    skuPriceReports,
    catalogGapSuggestions,
    pricePositionSummary,
    imageAuditList,
    reloadSourceLists,
    products,
    categories,
    articles,
    settings,
    onDataChange,
    onExit,
    onNotify,
    formatToman,
    toPersianDigits,
    formatDateFa,
    calcDiscountPercent,
    getProductTags,
    PRODUCT_TAGS,
    api,
    downloadAuthedFile,
    analyzeCatalog,
    suggestCatalogGaps,
    formatBandRange,
    assessProductImage,
    fileToOptimizedDataUrl,
    IMAGE_SPECS,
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
    ensureDiscoverySeeded
  };

  return (
    <AdminPanelProvider value={__adminCtx}>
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
          <nav className="lg:sticky lg:top-4 space-y-4" aria-label="منوی پنل مدیریت">
            {/* گروه ۱ — سفارش‌ها و مشتریان */}
            <div>
              <p className="text-[10px] font-semibold text-[var(--color-ink-subtle)] px-2 mb-1.5 tracking-wide">
                سفارش‌ها و مشتریان
              </p>
              <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                {(
                  [
                    {
                      id: 'orders' as const,
                      label: 'سفارش‌ها',
                      badge: pendingOrders ? toPersianDigits(pendingOrders) : undefined,
                    },
                    {
                      id: 'engagement' as const,
                      label: 'تعامل',
                      badge: pendingReviews ? toPersianDigits(pendingReviews) : undefined,
                    },
                    {
                      id: 'referral' as const,
                      label: 'باشگاه مشتریان',
                      badge: undefined as string | undefined,
                    },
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
                          tab === item.id
                            ? 'bg-white/20'
                            : 'bg-[var(--color-line)] text-[var(--color-ink-muted)]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* گروه ۲ — محصولات، محتوا و بازار */}
            <div>
              <p className="text-[10px] font-semibold text-[var(--color-ink-subtle)] px-2 mb-1.5 tracking-wide">
                محصولات، محتوا و بازار
              </p>
              <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                {(
                  [
                    {
                      id: 'products' as const,
                      label: 'محصولات',
                      badge: toPersianDigits(products.length),
                    },
                    {
                      id: 'articles' as const,
                      label: 'استودیو / مجله و سئو',
                      badge: undefined as string | undefined,
                    },
                    {
                      id: 'analytics' as const,
                      label: 'بازار و آمار',
                      badge: undefined as string | undefined,
                    },
                    {
                      id: 'competitors' as const,
                      label: 'رصد رقبا',
                      badge: pendingSources.length
                        ? toPersianDigits(pendingSources.length)
                        : undefined,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      tab === item.id
                        ? 'bg-[var(--color-ink)] dark:bg-[var(--color-surface-muted)] text-white dark:text-[var(--color-ink)] shadow-sm'
                        : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]'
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

            {/* گروه ۳ — تنظیمات و سیستم */}
            <div>
              <p className="text-[10px] font-semibold text-[var(--color-ink-subtle)] px-2 mb-1.5 tracking-wide">
                تنظیمات و سیستم
              </p>
              <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                <button
                  type="button"
                  onClick={() => setTab('settings')}
                  className={`w-full text-right px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    tab === 'settings'
                      ? 'bg-[var(--color-ink)] dark:bg-[var(--color-surface-muted)] text-white dark:text-[var(--color-ink)]'
                      : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]'
                  }`}
                >
                  تنظیمات و بکاپ
                </button>
                <button
                  type="button"
                  onClick={() => setTab('dashboard')}
                  className={`w-full text-right px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    tab === 'dashboard'
                      ? 'bg-[var(--color-ink)] dark:bg-[var(--color-surface-muted)] text-white dark:text-[var(--color-ink)]'
                      : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]'
                  }`}
                >
                  سیستم
                </button>
              </div>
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

      {tab === 'products' && <AdminProductsSection />}


      {/* TAB 2: ORDERS */}

      {tab === 'orders' && <AdminOrdersSection />}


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
      {tab === 'competitors' && <AdminCompetitorsSection />}


      {/* TAB 5: ARTICLES & SEO */}
      {tab === 'articles' && <AdminStudioSection />}


      {/* TAB 6: SETTINGS, BACKUP & HEALTH */}
      {tab === 'referral' && (
        <AdminReferralPanel />
      )}

      {tab === 'settings' && <AdminSettingsSection />}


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

      {/* product/merge/crop modals: AdminProductsSection */}
    </main>
      </div>
    </div>
    </AdminPanelProvider>
  );
}
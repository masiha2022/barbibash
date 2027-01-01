// @ts-nocheck
/**
 * AdminProductsSection — محصولات، موجودی، قیمت، مودال‌ها
 */
import { useState, useCallback, useEffect } from 'react';
import {
  Check, Copy, Crop, Download, Edit3, Eye, EyeOff, GitMerge, Loader2, Plus, Search,
  Sparkles, Star, Trash2, Upload, X, ImagePlus, RotateCcw, Printer, LogOut,
} from 'lucide-react';
import { api, downloadAuthedFile } from '../../api';
import type {
  Article, CategoryId, CategoryInfo, Product, ProductVariant, StoreSettings, VesselTheme,
  Order, Coupon, Review, RestockAlert, AnalyticsData, PriceLogEntry, AdminHealthSummary,
} from '../../types';
import {
  calcDiscountPercent, formatDateFa, formatToman, getProductTags, PRODUCT_TAGS, toPersianDigits,
} from '../../utils/format';
import { StudioVessel } from '../StudioVessel';
import { ImageCropModal } from '../ImageCropModal';
import { IMAGE_SPECS, assessProductImage, fileToOptimizedDataUrl } from '../../utils/imageOptimize';
import { analyzeCatalog, suggestCatalogGaps, formatBandRange } from '../../utils/marketPricing';
import {
  COMPETITOR_CATALOG, loadWatchlist, saveWatchlist, suggestCompetitors, tierLabel,
  scoreUnknownDomain, scoreUnknownDomainRelaxed, CLAIMS_NEUTRAL_POLICY,
  upsertCustomCompetitor, removeCustomCompetitor, findCompetitorById, findCompetitorByDomain,
  getFullCatalog, loadApprovedSources, loadRejectedSources, loadPendingSources,
  approveCompetitorSource, rejectCompetitorSource, restoreToPending, removeFromApproved,
  removeFromRejected, updateSourceRecord, runAutoDiscovery, ensureDiscoverySeeded,
  type CompetitorProfile, type CompetitorSourceRecord, type DomainScanResult, type CompetitorProductHit,
} from '../../utils/competitorIntel';
import { useAdminPanel } from './adminContext';


export function AdminProductsSection() {
  const {
    VESSEL_OPTIONS,
    hasActiveAdminFilters,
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
    handleUnauthorized,
    check,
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
    cand,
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
  } = useAdminPanel();


  const [simplePriceOpen, setSimplePriceOpen] = useState(false);
  const [simplePriceText, setSimplePriceText] = useState('');
  const [simpleCopied, setSimpleCopied] = useState(false);

  const rebuildSimplePriceText = useCallback(() => {
    const lines = (products || [])
      .filter((p) => p.published !== false)
      .map((p) => `${p.name} — ${formatToman(p.price)}`);
    setSimplePriceText(lines.join('\n'));
  }, [products]);

  useEffect(() => {
    if (simplePriceOpen) rebuildSimplePriceText();
  }, [simplePriceOpen, rebuildSimplePriceText, products]);

  return (
    <>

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

      {/* لیست قیمت ساده — کپی برای واتساپ */}
      <div className="rounded-xl border border-[var(--color-line)] bg-white dark:bg-[var(--color-surface)] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[var(--color-ink)]">لیست قیمت ساده (نام + قیمت)</p>
          <button
            type="button"
            onClick={() => setSimplePriceOpen((v) => !v)}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold border border-[var(--color-line)] cursor-pointer"
          >
            {simplePriceOpen ? 'بستن' : 'نمایش / ویرایش'}
          </button>
        </div>
        {simplePriceOpen && (
          <div className="space-y-2">
            <div className="max-h-56 overflow-auto rounded-lg border border-[var(--color-line)] divide-y divide-[var(--color-line)]">
              {(products || []).filter((p) => p.published !== false).map((prod) => (
                <div key={prod.id} className="flex items-center gap-2 px-2 py-1.5 text-xs">
                  <span className="flex-1 min-w-0 truncate font-medium text-[var(--color-ink)]">{prod.name}</span>
                  <input
                    type="number"
                    className="w-28 h-8 px-2 rounded-md border border-[var(--color-line)] text-left tabular-nums"
                    defaultValue={prod.price}
                    onBlur={async (e) => {
                      const next = Math.max(0, Math.round(Number(e.target.value) || 0));
                      if (next === prod.price) return;
                      try {
                        await api.updateProduct(prod.id, { price: next });
                        rebuildSimplePriceText();
                      } catch (err) {
                        console.error(err);
                      }
                    }}
                  />
                </div>
              ))}
            </div>
            <textarea
              className="w-full min-h-[120px] text-xs font-mono p-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-muted)]"
              value={simplePriceText}
              onChange={(e) => setSimplePriceText(e.target.value)}
              dir="rtl"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(simplePriceText);
                  setSimpleCopied(true);
                  setTimeout(() => setSimpleCopied(false), 2000);
                } catch { /* */ }
              }}
              className="w-full min-h-[40px] rounded-lg bg-[var(--color-berry)] text-white text-xs font-bold cursor-pointer"
            >
              {simpleCopied ? 'کپی شد ✓' : 'کپی لیست قیمت برای واتساپ'}
            </button>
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

    </>
  );
}

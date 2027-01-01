/** @ts-nocheck — domain section; types via AdminPanel context */
/**
 * AdminCompetitorsSection — رصد رقبا
 */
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


export function AdminCompetitorsSection() {
  const {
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

  return (
    <>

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
      
    </>
  );
}

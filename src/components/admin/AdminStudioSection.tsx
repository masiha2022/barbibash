/** @ts-nocheck — domain section; types via AdminPanel context */
/**
 * AdminStudioSection — مقالات و محتوای ویترین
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


export function AdminStudioSection() {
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
      
    </>
  );
}

// @ts-nocheck
/**
 * AdminSettingsSection — تنظیمات فروشگاه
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


export function AdminSettingsSection() {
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
              <div className="rounded-xl border border-[var(--color-line)] p-3 space-y-3 bg-[var(--color-surface-muted)]/40">
                <p className="text-xs font-bold text-[var(--color-ink)]">روش‌های ارسال</p>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(setDraft.tipaxEnabled)}
                    onChange={(e) => setSetDraft({ ...setDraft, tipaxEnabled: e.target.checked })}
                  />
                  <span>فعال‌سازی تیپاکس</span>
                </label>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[var(--color-ink-muted)]">شهرهای مجاز پیک</p>
                  <p className="text-[10px] text-[var(--color-ink-muted)] leading-relaxed">
                    هر شهر در یک خط. خالی بگذارید تا پیک برای <strong>همه شهرها</strong> فعال شود. پیش‌فرض: تهران
                  </p>
                  <textarea
                    rows={3}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]"
                    value={(setDraft.courierAllowedCities ?? ['تهران']).join('\n')}
                    onChange={(e) => {
                      const lines = e.target.value.split(/\n/).map((s) => s.trim()).filter(Boolean);
                      setSetDraft({ ...setDraft, courierAllowedCities: lines });
                    }}
                    placeholder={'تهران'}
                  />
                  <button
                    type="button"
                    className="text-[10px] font-bold text-[var(--color-berry)] cursor-pointer"
                    onClick={() => setSetDraft({ ...setDraft, courierAllowedCities: [] })}
                  >
                    فعال‌سازی پیک برای کل کشور (لیست خالی)
                  </button>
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
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-[var(--color-ink)] pt-2 border-t border-[var(--color-line)]">
              <input
                type="checkbox"
                checked={Boolean(setDraft.autoConfirmReturningCustomers !== false)}
                onChange={(e) =>
                  setSetDraft({ ...setDraft, autoConfirmReturningCustomers: e.target.checked })
                }
              />
              تأیید خودکار مشتریان قدیمی (مسیر سریع فیش بدون صف تأیید اولیه)
            </label>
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
    </>
  );
}

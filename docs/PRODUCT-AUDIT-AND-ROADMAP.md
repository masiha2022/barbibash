# BarbiBash — Product Audit & Roadmap

## Phase 1 (done)
- Design tokens + primitives (`.bb-btn`, `.bb-card`, `.bb-chip`, `.bb-skip-link`)
- Skip-to-content, focus-visible, ProductCard a11y
- Theme-color alignment

## Phase 2–3 (done)
- Sticky category filter bar + stronger active chips
- Shared RTL `Breadcrumb` on product & article pages
- Cart CRO: primary WhatsApp CTA + trust microcopy
- Floating WhatsApp improvements
- Token migration: ClaimTrustStrip, MobileStatsBar, FreeShippingProgress, Badge, TrustBadges, JournalPage, SuccessStories
- Empty catalog state with primary CTA

## Phase 4 (done)
- CartDrawer full hex → tokens
- App filter chips toward tokens
- `.bb-input` + mobile `.bb-filter-sticky` enhancements

## Phase 5 (this pack)
Customer-facing components fully migrated to design tokens:
- ProductDetailModal (258 → 0 hex)
- ArticleModal (50 → 0)
- CompareModal (42 → 0)
- AboutFaqModal, OrderTrackModal, AuthenticitySection
- RitualBuilderSection, WellnessAdvisorSection
- ProductCard, RecentViewsBar, ImageCropModal, LowStockBadge (verified)
- FloatingWhatsApp retains intentional WhatsApp brand greens (#25D366)

## Pending
- AdminPanel hex → tokens (internal tooling)
- Field Web Vitals post-deploy
- Backend-driven trust counters
- Full visual QA 320–1920 after deploy

# BarbiBash — Product Audit & Roadmap

## Phase 1 (done)
- Design tokens + primitives (`.bb-btn`, `.bb-card`, `.bb-chip`, `.bb-skip-link`)
- Skip-to-content, focus-visible, ProductCard a11y
- Theme-color alignment

## Phase 2–3 (done)
- Sticky category filter bar + stronger active chips
- Shared RTL `Breadcrumb` on product & article pages
- Cart CRO: primary WhatsApp CTA + trust microcopy
- Floating WhatsApp: mobile offset, motion-safe, clearer labels
- Token migration: ClaimTrustStrip, MobileStatsBar, FreeShippingProgress, Badge, TrustBadges, JournalPage, SuccessStories
- Tighter mobile trust/stats strips (above-the-fold)
- Empty catalog state with primary CTA

## Phase 4 (this pack)
- **CartDrawer**: full hex → design-token migration (surface, line, ink, berry, danger)
- **App.tsx**: tag/category filter chips and stock/wishlist controls migrated toward tokens
- **CSS**: `.bb-input` form primitive; mobile-enhanced `.bb-filter-sticky` (blur, tighter top offset)
- TrustBadges already token-complete (verified)

## Pending
- Remaining hex→token migration in AdminPanel and large modals (internal tooling, lower customer impact)
- Field Web Vitals measurement post-deploy (LCP / INP / CLS)
- Backend-driven trust counters (orders today, review counts)
- Full visual QA at 320–1920 breakpoints after deploy
- Optional: sticky search row on mobile without disturbing desktop header density

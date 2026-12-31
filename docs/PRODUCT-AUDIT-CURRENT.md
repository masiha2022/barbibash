# BarbiBash — Audit Report (Current State · 2026-12-31)

## 1. Discovery (reverse-engineered)

| Item | Status |
|------|--------|
| Model | RTL Persian supplement retail · WhatsApp checkout only · Cloudflare Workers |
| Routes | `/` · `/product/:id` · `/article/:id` · `/journal` · `/advisor` · `/admin` |
| Stack | React 19 · Vite 8 · Tailwind 4 · Design tokens in `index.css` |
| Primary conversion | Catalog → Product → Cart → WhatsApp |
| Admin | Route `/admin` only · `robots` Disallow · runtime noindex |

## 2. Already implemented (do not redo)

- Design tokens + `.bb-*` primitives, skip-link, focus-visible
- Homepage declutter (journal grid & SuccessStories off home)
- Sticky category filters, breadcrumbs
- Fake social proof numbers removed (`ordersToday={0}`)
- Trust lines from real reviews/stock when available
- Web Vitals observer utility
- Token migration across storefront + AdminPanel
- Build fix: JSX comments only (no HTML `<!-- -->` in TSX)

## 3. Prioritized findings

### CRITICAL
- None blocking purchase path after successful deploy of phase9-fix

### HIGH
- Cart WhatsApp copy was still formal vs owner’s preferred colloquial tone → **fixed this pack**
- Product card CTA was icon-only on desktop → **label “افزودن” on sm+ this pack**

### MEDIUM
- Field CWV measurement in Search Console / CrUX (requires traffic, not code)
- Optional public “orders today” API if real metrics are desired later

### LOW
- Further motion polish, bento experiments (avoid trend for trend’s sake)

## 4. Design direction (locked)

**Premium Soft Editorial Retail** · Berry `#C62872` on Canvas `#FFF7FA` · Vazirmatn · soft geometry · no heavy glass/3D

## 5. This implementation pack

| File | Change |
|------|--------|
| `CartDrawer.tsx` | Colloquial WA order message with product names, quantities, payable total, card request |
| `ProductCard.tsx` | Visible “افزودن” CTA on ≥sm; warning token for low stock |

## 6. Verification notes

- Do **not** claim LCP/INP/CLS numbers without field data
- After upload: `npm run build` must pass, then wrangler deploy, then hard refresh
- If CF cache HIT serves old HTML, Purge Cache once

## 7. Remaining (optional)

- Visual QA pass at 320–1920 on live URL after deploy
- Wire `TrustBadges stats={...}` where preferred in layout

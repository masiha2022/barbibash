# BarbiBash — Product Audit & Roadmap

## Phase 1–5 (done)
- Design system tokens + primitives, skip-link, focus, sticky filters, breadcrumbs
- Customer UI hex → tokens (Cart, Product/Article/Compare modals, advisors, etc.)
- Floating WhatsApp conversational order message (prior work)

## Phase 6 (this pack)
- **AdminPanel**: full hex → design tokens (848 → 0)
- **webVitals.ts**: real PerformanceObserver reporting (LCP/INP/CLS/TTFB) to gtag when present — no fabricated numbers
- **trustStats.ts**: computeTrustStats from reviews/products/orders; trustStatLines never invents counts
- **TrustBadges**: optional `stats` prop for real counters
- **main.tsx**: initWebVitals on load; error boundary uses tokens

### How to show real trust numbers on the storefront
```tsx
import { computeTrustStats } from './utils/trustStats';
import { TrustBadges } from './components/TrustBadges';

const stats = computeTrustStats({ reviews, products /*, orders if available */ });
<TrustBadges stats={stats} />
// or compact: <TrustBadges compact stats={stats} />
```

## Pending
- Wire `computeTrustStats` at call sites (ClaimTrustStrip / homepage) once preferred placement is chosen
- Field verification of Web Vitals in production (Chrome UX Report / Search Console)
- Visual QA matrix 320–1920 after deploy
- Optional Admin UI polish beyond tokens

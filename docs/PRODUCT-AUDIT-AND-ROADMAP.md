# BarbiBash — Product Audit & Roadmap

## Phase 1–7 (done)
- Design system, full storefront + AdminPanel token migration, Web Vitals, real trust stats wiring
- Fake orders/viewers removed; stable end-of-day discount timer

## Phase 8 (this pack)
- **App.tsx**: remaining hardcode hex → design tokens (215 → 0)
- **Admin SEO**: `noindex, nofollow` while `view === 'admin'` (in addition to `robots.txt` Disallow: /admin)
- Confirmed: public nav/footer already without «مدیریت» button; access only via `/admin`

## Pending (needs deploy / product decision)
- Optional public metrics API for real concurrent viewers
- Field CWV in Search Console
- Visual QA matrix 320–1920 on live URL

# BarbiBash — Product Audit & Roadmap

## Phase 1–6 (done)
- Design system, token migration (storefront + AdminPanel), Web Vitals observer, trustStats utility

## Phase 7 (this pack)
- **Removed fake social proof**: `ordersToday={12}` and `viewersOnline={7}` no longer hardcoded
- **MobileStatsBar**: hides order/viewer segments when value is 0; removed artificial viewer jitter
- **discountEndsAt**: end of local calendar day (stable), not `Date.now()+6h` per load
- **ClaimTrustStrip**: optional `realStatsLine` from `computeTrustStats` (approved reviews + in-stock products)
- **TrustCounter**: tokens only; no fake fluctuation
- **App.tsx**: wires `trustStats` / `trustStatsLine` from real `reviews` + `publishedProducts`

## Pending
- Public API for real “orders today” / concurrent viewers (if desired later)
- Field Web Vitals in Search Console after deploy
- Visual QA 320–1920 after deploy

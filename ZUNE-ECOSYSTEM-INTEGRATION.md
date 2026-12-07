# ZUNE Ecosystem Integration — Marketplace

Status: integration baseline / Phase 0.

## Marketplace ownership
Marketplace owns buyer-facing discovery, public catalog, store browsing, buyer account, cart, checkout initiation, buyer order views, promotions display, buyer notifications and delivery tracking.

## Admin-controlled capabilities consumed by Marketplace
- Categories and category ordering.
- Product visibility/moderation decisions and featured-product state.
- Product-card presentation policy and published marketplace templates.
- Home slides, banners, promotional placements and approved sponsored content.
- Coupon validation and checkout quote calculation.
- Delivery price/availability quote and buyer-owned tracking.
- Buyer notification preferences and system announcements.
- Support entry points and buyer-facing policy/settings.

## Integration requirements
1. Keep buyer-facing reads public only where intended; private buyer records remain authenticated and RLS-scoped.
2. Prices, discounts, coupon validity, seller verification, order status, payment confirmation and delivery completion must come from trusted server-side logic.
3. Use the shared ZUNE API Gateway for newly coordinated cross-surface routes; preserve current REST/RPC behavior until replacements pass regression tests.
4. Do not trust values sent by browser or Android client to calculate payable totals or mark an order paid/delivered.
5. Template publishing must target Marketplace/customer surfaces explicitly; seller dashboard and store storefront templates are separate audiences.
6. Show only approved ads/promotions and enforce campaign dates, placement and attribution server-side.
7. Notifications must be recipient-scoped; buyer clients must not display seller or driver operational payloads.

## Phased work
- P1: categories, product-card settings, published templates and content surfaces.
- P2: coupons, sponsored ads, flash deals, checkout quote and delivery quote consistency.
- P3: buyer orders, payment status and delivery tracking/proof-of-delivery synchronization.
- P4: notifications, support, feature visibility and analytics.
- P5: mobile navigation, Android deep-link/in-app routing and end-to-end regression.

## Acceptance tests
- Buyer sees only published/approved products, stores, campaigns and templates.
- Cart and checkout totals match server-side quote and order records.
- Coupon cannot be forged, reused outside its rules or applied to ineligible products.
- Buyer can access only their own order, notification and delivery tracking records.
- Driver location/proof is visible only to the correct buyer/seller/Admin parties.
- All critical navigation remains in the app's intended Marketplace flow.
- Empty, loading, error and retry states are explicit; no fake success or sample financial data.

# ZUNE API Contract — v1

This repository is one client surface of the ZUNE ecosystem. API access is provided by the existing shared Supabase project; this document defines the repository's supported scope and safe integration rules. It does **not** create a separate database or expose privileged credentials.

## Shared API base

- Project: `https://rpkogiieegqgxqbzwxwo.supabase.co`
- REST Data API: `/rest/v1`
- Authentication: `/auth/v1`
- Realtime: `/realtime/v1`
- Storage: `/storage/v1`
- Edge Functions: `/functions/v1/{function-slug}`

Use the existing Supabase JavaScript client already configured by this repository. Send the public publishable key as the `apikey` header and the signed-in user's access token as `Authorization: Bearer <access_token>` when calling user-authorized endpoints. Let Supabase RLS enforce row-level access.

## Common response and error rules

- Treat successful Supabase responses as data returned by the requested operation; do not assume a write succeeded until the response has no error.
- Surface safe, localized messages to users; keep technical details in diagnostics.
- Handle `401` as an expired/missing session and `403` as insufficient permission.
- Use bounded pagination, explicit selected columns, and request timeouts where appropriate.
- Do not retry non-idempotent writes automatically unless an idempotency mechanism is present.

## Security rules

- Browser/mobile code may contain only the Supabase publishable key.
- Never place a Supabase secret/service-role key, SMTP credential, payment-provider secret, or private signing key in this repository's client assets.
- Never authorize based on editable `user_metadata`; use verified auth claims, trusted server-side role checks, and RLS.
- Admin-only actions must be performed by a server-side Edge Function that independently verifies the caller's admin role.
- Do not expose generic unrestricted table CRUD as an external public API.
- Keep sensitive tables protected by RLS. A publishable key is not an authorization mechanism.

## Versioning and compatibility

This is the client contract label `v1`, not a claim that a new public gateway route has already been deployed. Existing Supabase REST, Auth, Realtime, Storage and Edge Function routes remain the actual transport. Breaking contract changes require a documented version update and coordinated client rollout.

## Operational status

The shared Supabase project and authenticated ZUNE API Gateway v1 are deployed. Per-repository public API keys, external partner access and a usage dashboard are not part of this release.

## Repository scope — Marketplace

Owns public customer-facing catalog discovery, store browsing, checkout initiation, order status presentation, Reels/live discovery, and customer notifications.

### Existing backend function integrations
- `zune-shopping-assistant` — shopping assistant requests.
- `marketplace-live` — marketplace live-shopping operations.
- `zune-send-push` — push delivery (server-side authorization required).
- `zune-order-payment-webhook` — payment-provider webhook receiver; never call it from a browser.

### Data access
Use the existing REST resources and RLS policies for public products/stores and the authenticated customer's own orders, profile and notification data. Never let the client set trusted order ownership, payment confirmation, seller verification, or delivery completion fields.


## API Gateway v1 implementation status

The authenticated gateway implementation is maintained in the Marketplace repository at `supabase/functions/zune-api-gateway/index.ts` and deployed to the shared Supabase project. Changes to its route set still require merge, security checks and a separately authorized production deployment. Each repository also contains `zune-api-client.js`, a small helper that calls the gateway through its existing authenticated Supabase client.

### Initial gateway routes
All requests use the Supabase Edge Function endpoint `/functions/v1/zune-api-gateway` with a signed-in user's session. The client helper sends a JSON body containing the route.

- `POST { route: "/v1/health" }` — authenticated service health response.
- `POST { route: "/v1/me" }` — returns the authenticated user's ID, email and trusted `app_metadata.role` (never editable `user_metadata`).
- `POST { route: "/v1/services" }` — returns the static repository ownership/capability registry.
- `POST { route: "/v1/checkout/quote", params: { items, address, coupon_code? } }` — read-only checkout quote using the existing buyer-session RPC.
- `POST { route: "/v1/seller/overview" }` — seller overview using the existing seller-identity-scoped RPC.
- `POST { route: "/v1/delivery/driver/queue" }` — active driver assigned-delivery queue.
- `POST { route: "/v1/delivery/seller/queue" }` — seller-owned delivery queue.
- `POST { route: "/v1/delivery/buyer/tracking", params: { delivery_id } }` — buyer-owned delivery tracking.

The gateway enforces a strict route allowlist, an 8 KB request-body cap, parameter validation, sanitized error envelopes, request IDs and no-store responses. It forwards the caller's JWT to existing RPCs, uses only the publishable key, and does not expose generic table CRUD or partner API keys.

### Client integration
Import `requestZuneApi` and the available route helpers from `zune-api-client.js`, passing the repository's existing authenticated Supabase client. The branch adds helpers for checkout quotes, seller overview, delivery queues and buyer tracking; those new routes are not live until the Gateway update is separately deployed. Existing direct Supabase/Auth/Realtime features remain unchanged during this staged rollout.


## API Gateway administration and enforcement

The shared project now has an Admin-only `zune-api-admin` Edge Function for Gateway operations. It independently validates the caller's Supabase session and active `profiles.role = 'admin'`; current ZUNE policy does not require MFA.

- Gateway suspension is enforced in `zune-api-gateway` before any route executes. The separate Admin control function remains available for recovery.
- Route permissions are enforced against the authenticated user's database profile role (`admin`, `buyer`, `vendor`, `driver`).
- Per-user, per-route rate limits use an atomic Postgres counter and return HTTP 429 with `Retry-After` and `X-RateLimit-*` headers.
- Configuration and counters live in the unexposed `private` schema with RLS enabled and forced. Client roles have no table access.
- Admin mutations are transactional with before/after state, actor, reason, request ID and origin recorded in `private.api_gateway_audit_logs`.
- The browser never receives the Supabase secret/service-role key. The management Edge Function is deployed with JWT verification enabled and repeats the active-admin check.

Default limits are 120 requests per 60 seconds for each configured route and role. Initial route permissions are least-privilege: checkout/tracking for buyers, seller routes for vendors, driver queue for drivers, and service registry for Admin. Health and identity are available to signed-in roles.

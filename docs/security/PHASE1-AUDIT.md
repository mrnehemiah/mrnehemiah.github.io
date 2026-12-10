# ZUNE Marketplace — Phase 1 Security Audit
Audit date: 2026-12-10
Status: Static/source and live-database review completed; runtime authorization tests remain outstanding. No production or Supabase changes made.

## Scope
Marketplace browser authentication and Supabase client configuration, system access guard, API Gateway and Admin Edge Function source, account lifecycle/profile-media migrations, GitHub validation workflow, live Supabase schema, Storage inventory, RLS policies, SECURITY DEFINER function inventory and Supabase Advisors.

## Confirmed positive controls
- All 194 public tables have RLS enabled.
- Browser Supabase configuration uses a publishable key; no service-role secret was found in the reviewed browser configuration.
- All 148 SECURITY DEFINER functions executable by authenticated users have a pinned search_path in the live catalog.
- Static inventory markers: 117/148 contain the current-session helper; 101/148 contain an Admin/role guard marker. These are triage indicators, not proof of authorization correctness.
- Of the 21 functions without common auth.uid()/zune_is_admin()/auth.jwt() markers, source inspection found several use the centralized zune_assert_admin() or seller-owner helper, while others expose intentionally public aggregate/configuration data. Each still needs individual behavior tests.
- Five SECURITY DEFINER functions are executable by anon. Four serve public marketplace data/session-helper use cases; one is a trigger-only Admin deletion guard. Review exact grants and preserve intended public reads; do not blanket-revoke.
- 29 RLS-enabled tables have no policies (16 private, 13 public); read-only privilege checks found no anon/authenticated SELECT/INSERT/UPDATE/DELETE grants on these tables. This is currently a closed-access posture, not a missing-policy exposure.
- Private Storage buckets zune-profile-posts and zune-profile-banners are present.
- Current Admin 2FA-off decision is preserved; no AAL2 enforcement is proposed.

## Findings and recommendations

### P1 — Profile content/media lifecycle enforcement
The deployed profile-post, likes/comments and media policies scope operations to owners or public published posts but do not consistently require a valid current session and active, non-removed account. A still-valid JWT after session revocation or account suspension could retain access until the relevant policy checks are strengthened.

Proposed remediation: use the reviewed Marketplace migration proposal in PR #340 only after its policy semantics and test plan are corrected/approved. Preserve public published-post visibility for the intended audience, owner-only writes and private media access. Decide explicitly whether "public" includes unauthenticated visitors; the current policy and proposal are TO authenticated, so public posts are visible to signed-in users only. The private media bucket must not be made public as a shortcut.

### P1 — Shared session helper is not an authentication predicate
public.zune_current_session_valid() returns true when auth.uid() is null to support intentionally public read policies. It must not be used alone to authorize private actions. Do not change it globally. Introduce a separate authenticated-session predicate for private operations if needed, and migrate consumers selectively after testing.

### P1 — SECURITY DEFINER function permissions require per-function decisions
Supabase Advisor reports 5 anon-executable and 148 authenticated-executable SECURITY DEFINER functions. Live catalog checks show pinned search_path on all 148 authenticated-executable functions. Several privileged RPCs call public.zune_assert_admin() and/or check session validity. Public read functions are intentionally available for marketplace data. Do not revoke EXECUTE globally: that would break legitimate Admin, Seller, buyer and public feed operations. Maintain a per-function inventory of intended callers, ownership/admin checks, session guard, side effects and exact grants. Review trigger-only functions separately from callable RPCs.

### P1 — Leaked password protection is disabled
Supabase Auth currently reports leaked-password protection disabled. Enable only after confirming plan availability, user-facing password policy and a controlled rollout; this requires explicit production Auth configuration approval.

### P2 — RLS policy performance backlog
Current Advisor findings: 76 Auth RLS initialization-plan warnings and 83 multiple-permissive-policy warnings. Optimize only after documenting effective access semantics and running buyer/seller/driver/admin regression tests.

### P2 — Private tables without policies
29 RLS-enabled tables have no policies, but current privilege checks found no client-role DML grants. Keep these server-only unless a documented client access use case is approved. Do not add broad policies merely to clear INFO findings.

### P2 — Wishlist aggregate RPC scope
The SECURITY DEFINER function zune_wishlist_counts(p_product_ids uuid[]) counts wishlist rows for caller-supplied product IDs without joining the product visibility/status rules. Although it returns aggregate counts rather than user identities, a signed-in caller who knows an unpublished or otherwise restricted product UUID may be able to infer its wishlist count. Confirm whether this is intentional; if not, constrain results to the same public/active product predicate used by Marketplace catalogue reads and add an authorization regression test before changing the function.

### P2 — Client configuration and supply chain
The Firebase browser API key is public client configuration, not a service-account secret. Restrict it to required APIs/apps and review App Check. Continue least-privilege CI permissions and pin third-party actions to reviewed SHAs where practical.

## Required validation before any production change
1. Test active, suspended, removed and revoked-session users across profile posts, likes/comments, banners and media.
2. Test owner A versus owner B and Admin document/media access.
3. Decide and test anonymous versus authenticated visibility for public profile posts.
4. Test all public marketplace reads after any helper/ACL change.
5. Test representative privileged Admin RPCs as buyer, seller, driver, inactive Admin, active Admin and revoked session.
6. Run Marketplace tests, Supabase RLS/storage regression tests and re-run Security/Performance Advisors.
7. Review each SQL diff, rollback plan and migration ordering; obtain explicit owner approval before applying to production.

No SQL was applied, no Edge Function was deployed, no Storage configuration was changed and no production data was modified during this audit.
# ZUNE Marketplace — Phase 1 Security Audit
Audit date: 2026-12-09
Status: Read-only review. No production or Supabase changes made.

## Scope
Marketplace browser authentication and Supabase client configuration, system access guard, API Gateway and Admin Edge Function source, recent account lifecycle/profile-media migrations, GitHub validation workflow, and the shared ZUNE Supabase project.

## Findings

### P1 — Profile content and media policies need session-lifecycle enforcement
Deployed policies for profile posts, likes, comments, profile-post media and profile-banner media scope access to the signed-in user's ID, but do not consistently call the session-validity guard or require an active, non-removed profile. A revoked or suspended session that still has a valid JWT may retain access to its own profile-content operations until token expiry.

Proposed remediation: add a reviewed migration that enforces active-account and session-validity predicates on policies as appropriate. Preserve public-post visibility and owner-only access. Add regression checks for active, suspended, removed and revoked-session users.

### P1 — Shared session helper has mixed public/authenticated semantics
The helper returns true for anonymous requests. This supports selected public catalogue/feed policies, but makes it unsafe as the sole authentication predicate.

Proposed remediation: introduce a separate authenticated-session helper that returns false when auth.uid() is null; migrate private operations selectively and keep intentional public reads working. Do not change the shared helper globally without testing every RLS consumer.

### P2 — Supabase Advisor backlog
Current checks report 76 RLS initialization-plan warnings and 83 multiple-permissive-policy warnings. These are optimization/review findings, not automatically access-control vulnerabilities.

Proposed remediation: consolidate duplicate policies only after recording existing row-access semantics and running buyer/seller/driver/admin regression tests.

### Positive controls observed
- All 194 public tables have RLS enabled.
- Browser configuration uses the Supabase publishable key; no service-role key was found in the reviewed browser client files.
- The nine deployed Edge Functions configured with verify_jwt=false were reviewed for their own JWT, signature, secret or cron authorization checks; no unguarded privileged endpoint was identified in this pass.
- Public profile lookup applies the saved profile-visibility preference.
- Current Admin 2FA-off policy is preserved; no AAL2 enforcement is proposed.

### Additional hardening
The Firebase client API key in web/mobile configuration is public client configuration, not a service-account secret. Restrict it to required APIs/apps and review Firebase App Check.

## Required validation before merge/deployment
1. Test profile-post CRUD, likes/comments, banner upload and media access for active, suspended, removed and revoked-session users.
2. Test anonymous public catalogue/feed access after any session-helper change.
3. Run Marketplace tests and relevant Supabase RLS/storage regression tests.
4. Review migration diff and rollback plan before applying it to production.

No SQL was applied, no Edge Function was deployed, and no production data was changed during this audit.
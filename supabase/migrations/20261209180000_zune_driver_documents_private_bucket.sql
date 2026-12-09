-- Proposed ZUNE Delivery storage hardening.
-- This migration is not applied by this PR. Review and approve before production deployment.
BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'zune-driver-documents',
  'zune-driver-documents',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Keep driver uploads restricted to the driver's own folder and active onboarding state.
DROP POLICY IF EXISTS "ZUNE drivers upload own documents" ON storage.objects;
CREATE POLICY "ZUNE drivers upload own documents"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'zune-driver-documents'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1 FROM public.delivery_driver_profiles d
    WHERE d.user_id = (SELECT auth.uid())
      AND d.status IN ('pending', 'active')
  )
  AND public.zune_current_session_valid()
);

DROP POLICY IF EXISTS "ZUNE drivers view own documents and admins review" ON storage.objects;
CREATE POLICY "ZUNE drivers view own documents and admins review"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'zune-driver-documents'
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR public.zune_is_admin()
  )
  AND public.zune_current_session_valid()
);

DROP POLICY IF EXISTS "ZUNE drivers update own pending documents" ON storage.objects;
CREATE POLICY "ZUNE drivers update own pending documents"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'zune-driver-documents'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1 FROM public.delivery_driver_profiles d
    WHERE d.user_id = (SELECT auth.uid())
      AND d.status IN ('pending', 'active')
  )
  AND public.zune_current_session_valid()
)
WITH CHECK (
  bucket_id = 'zune-driver-documents'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1 FROM public.delivery_driver_profiles d
    WHERE d.user_id = (SELECT auth.uid())
      AND d.status IN ('pending', 'active')
  )
  AND public.zune_current_session_valid()
);

DROP POLICY IF EXISTS "ZUNE drivers delete own pending documents" ON storage.objects;
CREATE POLICY "ZUNE drivers delete own pending documents"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'zune-driver-documents'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1 FROM public.delivery_driver_profiles d
    WHERE d.user_id = (SELECT auth.uid())
      AND d.status IN ('pending', 'active')
  )
  AND public.zune_current_session_valid()
);

COMMIT;

-- Validation required before applying:
-- 1. Upload as a pending/active driver to <auth.uid()>/<document_type>/<filename>.
-- 2. Confirm another driver cannot list, read, replace or delete that file.
-- 3. Confirm Admin can read the file through an authenticated Admin session.
-- 4. Confirm suspended/inactive drivers and revoked sessions are denied.
-- 5. Confirm MIME and 10 MB bucket limits are enforced.
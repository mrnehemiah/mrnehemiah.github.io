-- Proposed lifecycle/session hardening for ZUNE profile content and private media.
-- This migration is a review proposal only. Do not apply to production without owner approval.
BEGIN;

-- PROFILE POSTS
DROP POLICY IF EXISTS "profile posts visible to owner or public" ON public.zune_profile_posts;
CREATE POLICY "profile posts visible to owner or public"
ON public.zune_profile_posts FOR SELECT TO authenticated
USING (
  public.zune_current_session_valid()
  AND EXISTS (
    SELECT 1 FROM public.profiles viewer
    WHERE viewer.id = (SELECT auth.uid())
      AND COALESCE(viewer.account_status, 'active') = 'active'
      AND viewer.removed_at IS NULL
  )
  AND (
    author_id = (SELECT auth.uid())
    OR (
      visibility = 'public' AND status = 'published'
      AND EXISTS (
        SELECT 1 FROM public.profiles author
        WHERE author.id = zune_profile_posts.author_id
          AND COALESCE(author.account_status, 'active') = 'active'
          AND author.removed_at IS NULL
      )
    )
  )
);

DROP POLICY IF EXISTS "users create own profile posts" ON public.zune_profile_posts;
CREATE POLICY "users create own profile posts"
ON public.zune_profile_posts FOR INSERT TO authenticated
WITH CHECK (
  author_id = (SELECT auth.uid())
  AND public.zune_current_session_valid()
  AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND COALESCE(p.account_status, 'active') = 'active'
      AND p.removed_at IS NULL
  )
);

DROP POLICY IF EXISTS "users update own profile posts" ON public.zune_profile_posts;
CREATE POLICY "users update own profile posts"
ON public.zune_profile_posts FOR UPDATE TO authenticated
USING (
  author_id = (SELECT auth.uid())
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL)
)
WITH CHECK (
  author_id = (SELECT auth.uid())
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL)
);

DROP POLICY IF EXISTS "users delete own profile posts" ON public.zune_profile_posts;
CREATE POLICY "users delete own profile posts"
ON public.zune_profile_posts FOR DELETE TO authenticated
USING (
  author_id = (SELECT auth.uid())
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL)
);

-- PROFILE POST LIKES
DROP POLICY IF EXISTS "likes visible for readable posts" ON public.zune_profile_post_likes;
CREATE POLICY "likes visible for readable posts"
ON public.zune_profile_post_likes FOR SELECT TO authenticated
USING (
  public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles viewer WHERE viewer.id = (SELECT auth.uid()) AND COALESCE(viewer.account_status, 'active') = 'active' AND viewer.removed_at IS NULL)
  AND EXISTS (
    SELECT 1 FROM public.zune_profile_posts p
    WHERE p.id = zune_profile_post_likes.post_id
      AND (p.author_id = (SELECT auth.uid()) OR (p.visibility = 'public' AND p.status = 'published'))
  )
);

DROP POLICY IF EXISTS "users like public profile posts" ON public.zune_profile_post_likes;
CREATE POLICY "users like public profile posts"
ON public.zune_profile_post_likes FOR INSERT TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles viewer WHERE viewer.id = (SELECT auth.uid()) AND COALESCE(viewer.account_status, 'active') = 'active' AND viewer.removed_at IS NULL)
  AND EXISTS (SELECT 1 FROM public.zune_profile_posts p WHERE p.id = zune_profile_post_likes.post_id AND p.visibility = 'public' AND p.status = 'published')
);

DROP POLICY IF EXISTS "users remove own profile post likes" ON public.zune_profile_post_likes;
CREATE POLICY "users remove own profile post likes"
ON public.zune_profile_post_likes FOR DELETE TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL)
);

-- PROFILE POST COMMENTS
DROP POLICY IF EXISTS "comments visible for readable posts" ON public.zune_profile_post_comments;
CREATE POLICY "comments visible for readable posts"
ON public.zune_profile_post_comments FOR SELECT TO authenticated
USING (
  public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles viewer WHERE viewer.id = (SELECT auth.uid()) AND COALESCE(viewer.account_status, 'active') = 'active' AND viewer.removed_at IS NULL)
  AND EXISTS (
    SELECT 1 FROM public.zune_profile_posts p
    WHERE p.id = zune_profile_post_comments.post_id
      AND (p.author_id = (SELECT auth.uid()) OR (p.visibility = 'public' AND p.status = 'published'))
  )
);

DROP POLICY IF EXISTS "users comment on public profile posts" ON public.zune_profile_post_comments;
CREATE POLICY "users comment on public profile posts"
ON public.zune_profile_post_comments FOR INSERT TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles viewer WHERE viewer.id = (SELECT auth.uid()) AND COALESCE(viewer.account_status, 'active') = 'active' AND viewer.removed_at IS NULL)
  AND EXISTS (SELECT 1 FROM public.zune_profile_posts p WHERE p.id = zune_profile_post_comments.post_id AND p.visibility = 'public' AND p.status = 'published')
);

DROP POLICY IF EXISTS "users delete own profile post comments" ON public.zune_profile_post_comments;
CREATE POLICY "users delete own profile post comments"
ON public.zune_profile_post_comments FOR DELETE TO authenticated
USING (
  user_id = (SELECT auth.uid())
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL)
);

-- PRIVATE PROFILE-POST MEDIA
DROP POLICY IF EXISTS "profile post media visible to post audience" ON storage.objects;
CREATE POLICY "profile post media visible to post audience"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'zune-profile-posts'
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles viewer WHERE viewer.id = (SELECT auth.uid()) AND COALESCE(viewer.account_status, 'active') = 'active' AND viewer.removed_at IS NULL)
  AND EXISTS (
    SELECT 1 FROM public.zune_profile_posts p
    WHERE p.media_path = storage.objects.name
      AND (p.author_id = (SELECT auth.uid()) OR (p.visibility = 'public' AND p.status = 'published'))
  )
);

DROP POLICY IF EXISTS "users upload own profile post media" ON storage.objects;
CREATE POLICY "users upload own profile post media"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'zune-profile-posts'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL)
);

DROP POLICY IF EXISTS "users delete own profile post media" ON storage.objects;
CREATE POLICY "users delete own profile post media"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'zune-profile-posts'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND public.zune_current_session_valid()
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL)
);

-- PRIVATE PROFILE BANNERS
DROP POLICY IF EXISTS "zune profile banners owner read" ON storage.objects;
CREATE POLICY "zune profile banners owner read"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'zune-profile-banners' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text AND public.zune_current_session_valid() AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL));

DROP POLICY IF EXISTS "zune profile banners owner insert" ON storage.objects;
CREATE POLICY "zune profile banners owner insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'zune-profile-banners' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text AND public.zune_current_session_valid() AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL));

DROP POLICY IF EXISTS "zune profile banners owner update" ON storage.objects;
CREATE POLICY "zune profile banners owner update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'zune-profile-banners' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text AND public.zune_current_session_valid() AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL))
WITH CHECK (bucket_id = 'zune-profile-banners' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text AND public.zune_current_session_valid() AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL));

DROP POLICY IF EXISTS "zune profile banners owner delete" ON storage.objects;
CREATE POLICY "zune profile banners owner delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'zune-profile-banners' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text AND public.zune_current_session_valid() AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.account_status, 'active') = 'active' AND p.removed_at IS NULL));

COMMIT;

-- Required tests before applying:
-- A. Active user: profile post CRUD, likes/comments, banner/media upload and signed reads work.
-- B. Revoked session: every profile-content and media operation is denied.
-- C. Temporarily suspended or permanently removed user: profile-content and media operations are denied.
-- D. User A cannot read/update/delete User B's private post or media.
-- E. Active authenticated users can still read published public posts and their media.
-- F. Public catalogue, store and Reels access is unchanged.
-- G. Admin no-2FA policy remains unchanged.
-- Avoid casting user-editable JSON values when checking QR profile visibility.
CREATE OR REPLACE FUNCTION public.zune_get_public_profile_by_zune_id(p_zune_id text)
RETURNS TABLE(zune_id text, full_name text, is_verified boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT p.zune_id, p.full_name, p.is_verified
  FROM public.profiles p
  LEFT JOIN public.privacy_preferences pref ON pref.user_id=p.id
  WHERE p.zune_id=p_zune_id
    AND p.account_status='active'
    AND p.removed_at IS NULL
    AND COALESCE(pref.preferences #>> '{privacy,profile_public}', 'true') IS DISTINCT FROM 'false'
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.zune_get_public_profile_by_zune_id(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.zune_get_public_profile_by_zune_id(text) TO anon, authenticated;

-- ZUNE account lifecycle: user-initiated temporary deactivation/reactivation.
-- Requires an authenticated AAL2 session. This does not delete account or financial records.

CREATE OR REPLACE FUNCTION public.protect_account_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF auth.uid() = OLD.id
     AND NOT EXISTS (
       SELECT 1 FROM public.profiles
       WHERE id = auth.uid() AND role = 'admin'
     )
     AND current_setting('zune.account_lifecycle_rpc', true) IS DISTINCT FROM 'on'
     AND (
       NEW.account_status IS DISTINCT FROM OLD.account_status
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.removed_at IS DISTINCT FROM OLD.removed_at
       OR NEW.status_updated_by IS DISTINCT FROM OLD.status_updated_by
     )
  THEN
    RAISE EXCEPTION 'You cannot change your own account status';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.zune_set_my_account_lifecycle(p_action text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_status text;
  v_removal_type text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF COALESCE(auth.jwt() ->> 'aal', '') <> 'aal2' THEN
    RAISE EXCEPTION 'Thibitisha 2FA (AAL2) kabla ya kubadilisha hali ya akaunti.';
  END IF;

  IF p_action NOT IN ('deactivate', 'reactivate') THEN
    RAISE EXCEPTION 'Invalid account lifecycle action';
  END IF;

  SELECT account_status, removal_type
    INTO v_status, v_removal_type
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account profile not found';
  END IF;

  IF p_action = 'deactivate' THEN
    IF v_status = 'removed' THEN
      RAISE EXCEPTION 'Removed accounts cannot be deactivated';
    END IF;
    IF v_status = 'suspended' AND v_removal_type = 'temporary' THEN
      RETURN jsonb_build_object('ok', true, 'status', 'suspended', 'unchanged', true);
    END IF;

    PERFORM set_config('zune.account_lifecycle_rpc', 'on', true);
    UPDATE public.profiles
       SET account_status = 'suspended',
           suspended_at = now(),
           removed_at = NULL,
           removal_type = 'temporary',
           status_updated_by = v_uid
     WHERE id = v_uid;

    RETURN jsonb_build_object('ok', true, 'status', 'suspended');
  END IF;

  IF v_status <> 'suspended' OR v_removal_type IS DISTINCT FROM 'temporary' THEN
    RAISE EXCEPTION 'Only a temporarily deactivated account can be reactivated';
  END IF;

  PERFORM set_config('zune.account_lifecycle_rpc', 'on', true);
  UPDATE public.profiles
     SET account_status = 'active',
         suspended_at = NULL,
         removed_at = NULL,
         removal_type = NULL,
         status_updated_by = v_uid
   WHERE id = v_uid;

  RETURN jsonb_build_object('ok', true, 'status', 'active');
END;
$$;

REVOKE ALL ON FUNCTION public.zune_set_my_account_lifecycle(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.zune_set_my_account_lifecycle(text) TO authenticated;


-- Admin identities are protected at the database boundary, not only in the UI.
-- A profile role of 'admin' is authoritative for this guard. The Auth metadata
-- check is an additional fail-safe for auth.users deletion.

CREATE OR REPLACE FUNCTION public.zune_block_admin_account_deletion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  v_user_id uuid;
  v_is_admin boolean := false;
BEGIN
  IF TG_TABLE_SCHEMA = 'auth' AND TG_TABLE_NAME = 'users' THEN
    v_user_id := OLD.id;
    v_is_admin := COALESCE(OLD.raw_app_meta_data ->> 'role', '') = 'admin';
  ELSIF TG_TABLE_NAME = 'profiles' THEN
    v_user_id := OLD.id;
    v_is_admin := COALESCE(OLD.role, '') = 'admin';
  ELSIF TG_TABLE_NAME = 'account_deletion_requests' THEN
    v_user_id := COALESCE(NEW.user_id, OLD.user_id);
  ELSE
    RAISE EXCEPTION 'Unsupported table for admin deletion guard';
  END IF;

  IF NOT v_is_admin AND v_user_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = v_user_id AND p.role = 'admin'
    ) INTO v_is_admin;
  END IF;

  IF v_is_admin THEN
    RAISE EXCEPTION 'ZUNE_ADMIN_ACCOUNT_PROTECTED: Admin accounts cannot be deleted or scheduled for deletion.';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zune_block_admin_profile_delete ON public.profiles;
CREATE TRIGGER zune_block_admin_profile_delete
BEFORE DELETE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.zune_block_admin_account_deletion();

DROP TRIGGER IF EXISTS zune_block_admin_auth_user_delete ON auth.users;
CREATE TRIGGER zune_block_admin_auth_user_delete
BEFORE DELETE ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.zune_block_admin_account_deletion();

DROP TRIGGER IF EXISTS zune_block_admin_deletion_requests ON public.account_deletion_requests;
CREATE TRIGGER zune_block_admin_deletion_requests
BEFORE INSERT OR UPDATE OR DELETE ON public.account_deletion_requests
FOR EACH ROW EXECUTE FUNCTION public.zune_block_admin_account_deletion();

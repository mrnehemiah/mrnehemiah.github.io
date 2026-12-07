-- ZUNE temporary account deactivation: self-service, reversible, and no AAL2 requirement.
-- Customers remain deactivated until they explicitly reactivate after password sign-in.
-- No profile, order, wallet, payment, payout, or audit data is deleted.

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
  v_removed_at timestamptz;
  v_role text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('deactivate', 'reactivate') THEN
    RAISE EXCEPTION 'Invalid account lifecycle action';
  END IF;

  SELECT account_status, removal_type, removed_at, role
    INTO v_status, v_removal_type, v_removed_at, v_role
  FROM public.profiles WHERE id = v_uid FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Account profile not found'; END IF;
  IF lower(COALESCE(v_role, '')) = 'admin'
     OR lower(COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '')) = 'admin' THEN
    RAISE EXCEPTION 'ZUNE_ADMIN_ACCOUNT_PROTECTED: Admin accounts cannot use customer account deactivation.';
  END IF;

  IF p_action = 'deactivate' THEN
    IF v_status = 'removed' OR v_removed_at IS NOT NULL OR v_removal_type = 'permanent' THEN
      RAISE EXCEPTION 'Removed accounts cannot be temporarily deactivated';
    END IF;
    IF v_status = 'suspended' AND v_removal_type = 'temporary' THEN
      RETURN jsonb_build_object('ok', true, 'status', 'suspended', 'unchanged', true);
    END IF;
    IF v_status = 'suspended' AND v_removal_type IS DISTINCT FROM 'temporary' THEN
      RAISE EXCEPTION 'An account suspended by Admin or policy cannot be reactivated by the customer.';
    END IF;
    PERFORM set_config('zune.account_lifecycle_rpc', 'on', true);
    UPDATE public.profiles
       SET account_status = 'suspended', suspended_at = now(), removed_at = NULL,
           removal_type = 'temporary', status_updated_by = v_uid
     WHERE id = v_uid;
    RETURN jsonb_build_object('ok', true, 'status', 'suspended');
  END IF;

  IF v_status <> 'suspended' OR v_removal_type IS DISTINCT FROM 'temporary' OR v_removed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Only a temporarily deactivated account can be reactivated';
  END IF;
  PERFORM set_config('zune.account_lifecycle_rpc', 'on', true);
  UPDATE public.profiles
     SET account_status = 'active', suspended_at = NULL, removed_at = NULL,
         removal_type = NULL, status_updated_by = v_uid
   WHERE id = v_uid;
  RETURN jsonb_build_object('ok', true, 'status', 'active');
END;
$$;

REVOKE ALL ON FUNCTION public.zune_set_my_account_lifecycle(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.zune_set_my_account_lifecycle(text) TO authenticated;

-- ZUNE AUTO permanent account deletion with a 30-day grace period.
-- Financial/order records are retained; personal identifiers are anonymized.
-- Requests with outstanding obligations are automatically held and rechecked every 15 minutes.

CREATE TABLE IF NOT EXISTS public.account_deletion_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL,
  subject_user_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('completed_anonymization')),
  completed_at timestamptz NOT NULL DEFAULT now(),
  retained_financial_records boolean NOT NULL DEFAULT true,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE public.account_deletion_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_deletion_audit FROM PUBLIC, anon;
GRANT SELECT ON public.account_deletion_audit TO authenticated;
DROP POLICY IF EXISTS "Admins can view account deletion audit" ON public.account_deletion_audit;
CREATE POLICY "Admins can view account deletion audit"
  ON public.account_deletion_audit FOR SELECT TO authenticated
  USING (public.zune_is_admin() AND public.zune_current_session_valid());

CREATE INDEX IF NOT EXISTS account_deletion_requests_auto_due_idx
  ON public.account_deletion_requests (scheduled_for, requested_at)
  WHERE deletion_type = 'permanent' AND status IN ('pending','blocked');

CREATE OR REPLACE FUNCTION public.account_deletion_set_cancelled_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_setting('zune.account_deletion_worker', true) = 'on' THEN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
  END IF;
  IF OLD.status IN ('pending','blocked') AND NEW.status = 'cancelled' THEN
    NEW.cancelled_at := pg_catalog.now();
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Only cancellation of a pending or blocked deletion request is allowed';
END;
$$;

CREATE OR REPLACE FUNCTION public.zune_cancel_my_account_deletion(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_status text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.zune_current_session_valid() THEN
    RAISE EXCEPTION 'SESSION_REVOKED' USING ERRCODE = '28000';
  END IF;
  SELECT status INTO v_status
  FROM public.account_deletion_requests
  WHERE id = p_request_id AND user_id = v_uid AND deletion_type = 'permanent'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deletion request not found'; END IF;
  IF v_status NOT IN ('pending','blocked') THEN
    RAISE EXCEPTION 'This deletion request can no longer be cancelled';
  END IF;
  UPDATE public.account_deletion_requests
  SET status = 'cancelled', cancelled_at = now(), updated_at = now()
  WHERE id = p_request_id AND user_id = v_uid;
  RETURN jsonb_build_object('ok', true, 'status', 'cancelled');
END;
$$;

REVOKE ALL ON FUNCTION public.zune_cancel_my_account_deletion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.zune_cancel_my_account_deletion(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.zune_process_due_account_deletions(p_batch_size integer DEFAULT 50)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth, pg_temp
AS $$
DECLARE
  r record;
  v_blockers jsonb;
  v_processed integer := 0;
  v_blocked integer := 0;
  v_role text;
BEGIN
  PERFORM set_config('zune.account_deletion_worker', 'on', true);
  IF p_batch_size < 1 OR p_batch_size > 200 THEN
    RAISE EXCEPTION 'Invalid batch size';
  END IF;

  FOR r IN
    SELECT id, user_id
    FROM public.account_deletion_requests
    WHERE deletion_type = 'permanent'
      AND status IN ('pending','blocked')
      AND scheduled_for <= now()
    ORDER BY scheduled_for, requested_at
    LIMIT p_batch_size
    FOR UPDATE SKIP LOCKED
  LOOP
    v_blockers := '[]'::jsonb;

    SELECT lower(coalesce(p.role::text,'')) INTO v_role
    FROM public.profiles p WHERE p.id = r.user_id;

    IF v_role = 'admin' OR EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = r.user_id AND lower(coalesce(u.raw_app_meta_data->>'role','')) IN ('admin','super_admin')
    ) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','admin_protected'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = r.user_id) OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = r.user_id) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','account_identity_missing'));
    END IF;

    IF EXISTS (SELECT 1 FROM public.orders WHERE buyer_id = r.user_id AND status::text NOT IN ('completed','cancelled')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','open_buyer_orders'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.orders WHERE vendor_id = r.user_id AND status::text NOT IN ('completed','cancelled')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','open_seller_orders'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.payments WHERE buyer_id = r.user_id AND payment_status = 'pending') THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','pending_payments'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.transaction_disputes WHERE (buyer_id = r.user_id OR seller_id = r.user_id) AND status NOT IN ('resolved','rejected')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','open_disputes'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.wallets WHERE user_id = r.user_id AND coalesce(balance,0) > 0) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','wallet_balance'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.wallet_refund_requests WHERE user_id = r.user_id AND status IN ('awaiting_user_choice','pending','approved','processing')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','pending_refunds'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.withdrawal_requests WHERE user_id = r.user_id AND status IN ('pending','under_review','approved','processing')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','pending_withdrawals'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.zune_seller_payout_requests WHERE seller_id = r.user_id AND status IN ('pending','under_review','approved')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','pending_seller_payouts'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.zune_payment_allocations WHERE seller_id = r.user_id AND coalesce(payout_status,'pending') NOT IN ('paid','cancelled','reversed')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','unsettled_seller_allocations'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.zune_driver_payment_records WHERE driver_id = r.user_id AND status NOT IN ('paid','completed','rejected','cancelled')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','pending_driver_payouts'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.zune_return_requests WHERE (buyer_id = r.user_id OR seller_id = r.user_id) AND status IN ('requested','approved','return_in_transit','received')) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','open_return_requests'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.stores WHERE owner_id = r.user_id AND is_active = true) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','active_storefront'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.products WHERE vendor_id = r.user_id AND removed_at IS NULL AND seller_archived_at IS NULL) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','active_seller_products'));
    END IF;
    IF EXISTS (SELECT 1 FROM public.delivery_driver_profiles WHERE user_id = r.user_id)
       OR EXISTS (SELECT 1 FROM public.delivery_driver_documents WHERE user_id = r.user_id) THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object('code','driver_offboarding_review'));
    END IF;

    IF jsonb_array_length(v_blockers) > 0 THEN
      UPDATE public.account_deletion_requests
      SET status = 'blocked', blocker_details = v_blockers, updated_at = now()
      WHERE id = r.id;
      v_blocked := v_blocked + 1;
      CONTINUE;
    END IF;

    UPDATE public.account_deletion_requests
    SET status = 'processing', processing_started_at = now(), updated_at = now()
    WHERE id = r.id;

    -- Keep financial and order references intact. Erase direct identifiers and
    -- permanently disable the Auth identity instead of cascading profile FKs.
    UPDATE public.profiles
    SET full_name = 'Deleted ZUNE Account',
        email = NULL,
        phone_number = NULL,
        avatar_path = NULL,
        date_of_birth = NULL,
        gender = NULL,
        residential_address = NULL,
        account_status = 'removed',
        removed_at = now(),
        suspended_at = NULL,
        removal_type = 'permanent',
        status_updated_by = NULL
    WHERE id = r.user_id;

    UPDATE auth.users
    SET email = NULL,
        phone = NULL,
        raw_user_meta_data = '{}'::jsonb,
        banned_until = now() + interval '100 years',
        updated_at = now()
    WHERE id = r.user_id;

    DELETE FROM auth.sessions WHERE user_id = r.user_id;
    DELETE FROM auth.refresh_tokens WHERE user_id = r.user_id;
    DELETE FROM auth.identities WHERE user_id = r.user_id;
    UPDATE public.user_roles
    SET is_active = false, updated_at = now()
    WHERE user_id = r.user_id;

    -- Remove buyer delivery contact details while retaining order amounts,
    -- statuses, identifiers, payment links and seller/driver financial history.
    DELETE FROM public.delivery_addresses WHERE user_id = r.user_id;

    UPDATE public.seller_applications
    SET owner_name = 'Deleted account',
        phone = NULL,
        country = NULL,
        city = NULL,
        tin_number = NULL,
        address = NULL,
        email = NULL,
        id_number = NULL,
        id_type = NULL,
        district = NULL,
        region = NULL,
        street = NULL
    WHERE user_id = r.user_id;

    UPDATE public.stores
    SET phone = NULL, region = NULL, district = NULL, address = NULL, email = NULL
    WHERE owner_id = r.user_id AND is_active = false;

    UPDATE public.orders
    SET recipient_name = 'Deleted customer',
        recipient_phone = NULL,
        recipient_email = NULL,
        delivery_address = NULL,
        delivery_region = NULL,
        delivery_district = NULL,
        delivery_ward = NULL,
        delivery_country = NULL,
        delivery_notes = NULL,
        delivery_latitude = NULL,
        delivery_longitude = NULL
    WHERE buyer_id = r.user_id;

    INSERT INTO public.account_deletion_audit(request_id, subject_user_id, action, details)
    VALUES (r.id, r.user_id, 'completed_anonymization',
      jsonb_build_object('auth_identity_disabled', true, 'financial_records_retained', true));

    UPDATE public.account_deletion_requests
    SET status = 'completed', completed_at = now(), blocker_details = '[]'::jsonb, updated_at = now()
    WHERE id = r.id;

    v_processed := v_processed + 1;
  END LOOP;

  RETURN jsonb_build_object('processed', v_processed, 'blocked', v_blocked);
END;
$$;

REVOKE ALL ON FUNCTION public.zune_process_due_account_deletions(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.zune_process_due_account_deletions(integer) TO service_role;

DO $$
DECLARE v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id FROM cron.job WHERE jobname = 'zune-auto-permanent-account-deletion';
  IF v_job_id IS NOT NULL THEN PERFORM cron.unschedule(v_job_id); END IF;
  PERFORM cron.schedule(
    'zune-auto-permanent-account-deletion',
    '*/15 * * * *',
    'select public.zune_process_due_account_deletions(50);'
  );
END;
$$;

-- Admin-only delivery tracking with a dedicated audit event.
-- Buyer tracking remains unchanged and continues enforcing checkout ownership.

CREATE OR REPLACE FUNCTION public.zune_delivery_admin_tracking(p_delivery_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Tafadhali ingia kwenye akaunti yako kwanza.'
      USING ERRCODE = '28000';
  END IF;

  -- This checks the active session, profiles.role, account_status and removed_at.
  IF NOT public.zune_is_admin() THEN
    RAISE EXCEPTION 'Admin pekee ndiye anayeruhusiwa kuona tracking za wateja wote.'
      USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'delivery_id', d.id,
    'order_numbers', COALESCE((
      SELECT jsonb_agg(x.public_id ORDER BY x.public_id)
      FROM (
        SELECT DISTINCT COALESCE(o.public_order_id, o.order_number) AS public_id
        FROM public.orders o
        WHERE o.checkout_id = d.checkout_id AND o.vendor_id = d.vendor_id
      ) x
    ), '[]'::jsonb),
    'status', d.status,
    'delivery_fee', d.delivery_fee,
    'currency', d.currency,
    'estimated_delivery_at', d.estimated_delivery_at,
    'eta_updated_at', d.eta_updated_at,
    'created_at', d.created_at,
    'seller_handover_confirmed_at', d.seller_handover_confirmed_at,
    'driver_pickup_confirmed_at', d.driver_pickup_confirmed_at,
    'driver_delivered_at', d.driver_delivered_at,
    'buyer_confirmed_at', d.buyer_confirmed_at,
    'proof_of_delivery_path', d.proof_of_delivery_path,
    'last_location', CASE
      WHEN d.last_latitude IS NOT NULL AND d.last_longitude IS NOT NULL
      THEN jsonb_build_object(
        'latitude', d.last_latitude,
        'longitude', d.last_longitude,
        'updated_at', d.last_location_at
      )
      ELSE NULL
    END,
    'destination', jsonb_build_object(
      'name', c.recipient_name,
      'phone', c.recipient_phone,
      'address', c.delivery_address,
      'region', c.region,
      'district', c.district,
      'latitude', c.latitude,
      'longitude', c.longitude
    ),
    'driver', CASE WHEN dp.user_id IS NOT NULL THEN jsonb_build_object(
      'name', dp.full_name,
      'phone', dp.phone_number,
      'vehicle_type', dp.vehicle_type,
      'vehicle_registration', dp.vehicle_registration
    ) ELSE NULL END,
    'events', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'event_type', e.event_type,
          'note', e.note,
          'created_at', e.created_at
        ) ORDER BY e.created_at ASC
      )
      FROM public.zune_delivery_events e
      WHERE e.delivery_id = d.id AND e.event_type <> 'location_updated'
    ), '[]'::jsonb)
  )
  INTO v_result
  FROM public.order_deliveries d
  JOIN public.order_checkouts c ON c.id = d.checkout_id
  LEFT JOIN public.delivery_driver_profiles dp ON dp.user_id = d.assigned_driver_id
  WHERE d.id = p_delivery_id;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'Delivery haijapatikana.';
  END IF;

  -- Store only the delivery identifier in the audit record; do not duplicate PII.
  INSERT INTO private.api_gateway_audit_logs (
    id, actor_id, action, route, reason, after_state, request_id, origin, created_at
  ) VALUES (
    gen_random_uuid(),
    auth.uid(),
    'admin_delivery_tracking_view',
    '/v1/delivery/admin/tracking',
    'Admin viewed customer delivery tracking details',
    jsonb_build_object('delivery_id', p_delivery_id),
    NULL,
    'zune-api-gateway',
    now()
  );

  RETURN v_result;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.zune_delivery_admin_tracking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.zune_delivery_admin_tracking(uuid) TO authenticated;

INSERT INTO private.api_gateway_permissions (route, role, enabled, updated_by, reason)
VALUES (
  '/v1/delivery/admin/tracking',
  'admin',
  true,
  NULL,
  'Dedicated Admin tracking access; database RPC independently verifies Admin and records each view.'
)
ON CONFLICT (route, role) DO UPDATE
SET enabled = EXCLUDED.enabled,
    updated_by = EXCLUDED.updated_by,
    updated_at = now(),
    reason = EXCLUDED.reason;

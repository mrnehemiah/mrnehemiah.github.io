-- ZUNE transactional order emails: role-specific customer/seller events and driver assignment email.
-- Uses the existing notification_types -> notification_outbox -> zune-notification-worker pipeline.
-- No tables, columns, RLS policies, or existing order/delivery records are changed.

CREATE OR REPLACE FUNCTION private.zune_notify_order_parties()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_seller_id uuid;
  v_buyer_name text;
  v_buyer_zune_id text;
  v_buyer_phone text;
  v_store_name text;
  v_store_id text;
  v_product_name text;
  v_order_public_id text;
  v_payment_method text;
  v_delivery_address text;
  v_region text;
  v_district text;
  v_ward text;
  v_lat double precision;
  v_lng double precision;
  v_amount numeric;
  v_title_sw text;
  v_title_en text;
  v_body_sw text;
  v_body_en text;
BEGIN
  SELECT p.vendor_id, p.title
    INTO v_seller_id, v_product_name
    FROM public.products p
   WHERE p.id = NEW.product_id;

  SELECT pr.full_name, pr.zune_id, pr.phone_number
    INTO v_buyer_name, v_buyer_zune_id, v_buyer_phone
    FROM public.profiles pr
   WHERE pr.id = NEW.buyer_id;

  SELECT s.store_name, s.store_code
    INTO v_store_name, v_store_id
    FROM public.stores s
   WHERE s.owner_id = coalesce(NEW.vendor_id, v_seller_id)
   ORDER BY s.created_at
   LIMIT 1;

  v_order_public_id := coalesce(nullif(NEW.public_order_id,''), nullif(NEW.order_number::text,''), NEW.id::text);
  v_amount := coalesce(NEW.total_price, 0);
  v_payment_method := NEW.payment_method;

  SELECT c.delivery_address, c.region, c.district, c.ward, c.latitude, c.longitude
    INTO v_delivery_address, v_region, v_district, v_ward, v_lat, v_lng
    FROM public.order_checkouts c
   WHERE c.id = NEW.checkout_id;

  IF TG_OP = 'INSERT' THEN
    IF NEW.buyer_id IS NOT NULL THEN
      INSERT INTO public.notifications
        (user_id, type, title_sw, title_en, body_sw, body_en, action_url, data)
      VALUES
        (NEW.buyer_id, 'order_received',
         'Oda yako imepokelewa', 'Your order has been received',
         'Tumepokea oda ' || v_order_public_id || '. Duka ' || coalesce(v_store_name,'ZUNE Seller') || ' litashughulikia oda yako.',
         'We received order ' || v_order_public_id || '. ' || coalesce(v_store_name,'Your store') || ' will process your order.',
         '/account.html?tab=tracking',
         jsonb_build_object(
           'event_key','order_received','order_id',v_order_public_id,'order_uuid',NEW.id,
           'store_name',v_store_name,'store_id',v_store_id,'product_name',v_product_name,
           'quantity',NEW.quantity,'amount',v_amount,'payment_method',v_payment_method,
           'delivery_address',v_delivery_address,'region',v_region,'district',v_district,'ward',v_ward
         ));
    END IF;

    IF v_seller_id IS NOT NULL AND v_seller_id <> NEW.buyer_id THEN
      INSERT INTO public.notifications
        (user_id, type, title_sw, title_en, body_sw, body_en, action_url, data)
      VALUES
        (v_seller_id, 'seller_new_order',
         'Umepokea oda mpya', 'You received a new order',
         'Duka lako limepokea oda ' || v_order_public_id || ' kutoka kwa ' || coalesce(v_buyer_name,'mnunuzi') || '.',
         'Your store received order ' || v_order_public_id || ' from ' || coalesce(v_buyer_name,'a customer') || '.',
         '/seller/dashboard.html?tab=orders',
         jsonb_build_object(
           'event_key','seller_new_order','order_id',v_order_public_id,'order_uuid',NEW.id,
           'store_name',v_store_name,'store_id',v_store_id,'product_name',v_product_name,
           'quantity',NEW.quantity,'amount',v_amount,'payment_method',v_payment_method,
           'buyer_name',v_buyer_name,'buyer_zune_id',v_buyer_zune_id,'buyer_phone',v_buyer_phone,
           'delivery_address',v_delivery_address,'region',v_region,'district',v_district,'ward',v_ward,
           'map_url',case when v_lat is not null and v_lng is not null
             then 'https://www.google.com/maps?q=' || v_lat::text || ',' || v_lng::text else null end
         ));
    END IF;

    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    CASE NEW.status::text
      WHEN 'confirmed' THEN
        v_title_sw := 'Oda imethibitishwa'; v_title_en := 'Order confirmed';
        v_body_sw := 'Oda yako imethibitishwa.'; v_body_en := 'Your order has been confirmed.';
      WHEN 'completed' THEN
        v_title_sw := 'Oda imekamilika'; v_title_en := 'Order completed';
        v_body_sw := 'Oda yako imewekwa kuwa imekamilika.'; v_body_en := 'Your order has been marked as completed.';
      WHEN 'cancelled' THEN
        v_title_sw := 'Oda imeghairiwa'; v_title_en := 'Order cancelled';
        v_body_sw := 'Oda yako imeghairiwa.'; v_body_en := 'Your order has been cancelled.';
      ELSE
        v_title_sw := 'Hali ya oda imebadilika'; v_title_en := 'Order status updated';
        v_body_sw := 'Hali ya oda yako imebadilika kuwa: ' || NEW.status::text;
        v_body_en := 'Your order status changed to: ' || NEW.status::text;
    END CASE;

    INSERT INTO public.notifications
      (user_id, type, title_sw, title_en, body_sw, body_en, data)
    VALUES
      (NEW.buyer_id, 'order', v_title_sw, v_title_en, v_body_sw, v_body_en,
       jsonb_build_object('order_id',v_order_public_id,'order_uuid',NEW.id,'status',NEW.status));

    IF v_seller_id IS NOT NULL AND v_seller_id <> NEW.buyer_id THEN
      INSERT INTO public.notifications
        (user_id, type, title_sw, title_en, body_sw, body_en, data)
      VALUES
        (v_seller_id, 'order', 'Hali ya oda imebadilika', 'Order status updated',
         'Hali ya oda ya bidhaa yako imebadilika kuwa: ' || NEW.status::text,
         'The status of your product order changed to: ' || NEW.status::text,
         jsonb_build_object('order_id',v_order_public_id,'order_uuid',NEW.id,'status',NEW.status));
    END IF;
  END IF;

  IF OLD.payment_status IS DISTINCT FROM NEW.payment_status AND NEW.payment_status IS NOT NULL THEN
    IF lower(NEW.payment_status) IN ('paid','completed','success','successful') THEN
      v_title_sw := 'Malipo yamethibitishwa'; v_title_en := 'Payment confirmed';
      v_body_sw := 'Malipo ya oda yako yamethibitishwa.'; v_body_en := 'Payment for your order has been confirmed.';
    ELSIF lower(NEW.payment_status) IN ('failed','cancelled','declined') THEN
      v_title_sw := 'Malipo hayajakamilika'; v_title_en := 'Payment was not completed';
      v_body_sw := 'Malipo ya oda yako hayajakamilika. Tafadhali kagua hali ya malipo.';
      v_body_en := 'Your order payment was not completed. Please check the payment status.';
    ELSE
      v_title_sw := 'Hali ya malipo imebadilika'; v_title_en := 'Payment status updated';
      v_body_sw := 'Hali ya malipo imebadilika kuwa: ' || NEW.payment_status;
      v_body_en := 'Payment status changed to: ' || NEW.payment_status;
    END IF;

    INSERT INTO public.notifications
      (user_id, type, title_sw, title_en, body_sw, body_en, data)
    VALUES
      (NEW.buyer_id, 'payment', v_title_sw, v_title_en, v_body_sw, v_body_en,
       jsonb_build_object('order_id',v_order_public_id,'order_uuid',NEW.id,'payment_status',NEW.payment_status));

    IF v_seller_id IS NOT NULL AND v_seller_id <> NEW.buyer_id
       AND lower(NEW.payment_status) IN ('paid','completed','success','successful') THEN
      INSERT INTO public.notifications
        (user_id, type, title_sw, title_en, body_sw, body_en, data)
      VALUES
        (v_seller_id, 'payment', 'Malipo ya oda yamethibitishwa', 'Order payment confirmed',
         'Malipo ya oda ya bidhaa yako yamethibitishwa.',
         'Payment for your product order has been confirmed.',
         jsonb_build_object('order_id',v_order_public_id,'order_uuid',NEW.id,'payment_status',NEW.payment_status));
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.zune_delivery_order_notification_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_driver uuid;
  v_status text;
  v_title_sw text;
  v_title_en text;
  v_body_sw text;
  v_body_en text;
  v_data jsonb;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.zune_current_session_valid() THEN
    RAISE EXCEPTION 'SESSION_REVOKED' USING ERRCODE = '28000';
  END IF;

  v_driver := NEW.assigned_driver_id;

  IF (TG_OP = 'INSERT' AND v_driver IS NOT NULL)
     OR (TG_OP = 'UPDATE' AND NEW.assigned_driver_id IS DISTINCT FROM OLD.assigned_driver_id) THEN
    SELECT jsonb_build_object(
      'event_key','driver_delivery_assigned',
      'delivery_id',d.id,
      'status',d.status,
      'order_id',coalesce(o.public_order_id,nullif(o.order_number::text,''),o.id::text),
      'order_uuid',o.id,
      'store_name',s.store_name,
      'store_id',s.store_code,
      'pickup_address',concat_ws(', ',s.address,s.district,s.region),
      'buyer_name',coalesce(c.recipient_name,bp.full_name),
      'buyer_zune_id',bp.zune_id,
      'buyer_phone',coalesce(c.recipient_phone,bp.phone_number),
      'delivery_address',c.delivery_address,
      'region',c.region,
      'district',c.district,
      'ward',c.ward,
      'map_url',case when c.latitude is not null and c.longitude is not null
        then 'https://www.google.com/maps?q=' || c.latitude::text || ',' || c.longitude::text else null end,
      'items',(select string_agg(coalesce(pr.title,'Bidhaa') || ' × ' || oi.quantity::text, ', ')
                 from public.orders oi
                 left join public.products pr on pr.id=oi.product_id
                where oi.checkout_id=d.checkout_id and oi.vendor_id=d.vendor_id),
      'payment_method',c.payment_method,
      'delivery_fee',d.delivery_fee,
      'currency',d.currency
    )
    INTO v_data
    FROM public.order_deliveries d
    JOIN public.order_checkouts c ON c.id=d.checkout_id
    LEFT JOIN public.profiles bp ON bp.id=c.buyer_id
    LEFT JOIN public.stores s ON s.owner_id=d.vendor_id
    LEFT JOIN LATERAL (
      SELECT x.id,x.public_order_id,x.order_number
        FROM public.orders x
       WHERE x.checkout_id=d.checkout_id AND x.vendor_id=d.vendor_id
       ORDER BY x.created_at
       LIMIT 1
    ) o ON true
    WHERE d.id=NEW.id
    LIMIT 1;

    v_data := coalesce(v_data,'{}'::jsonb) || jsonb_build_object(
      'details', jsonb_build_object(
        'order_id',v_data->'order_id',
        'store_name',v_data->'store_name',
        'store_id',v_data->'store_id',
        'buyer_name',v_data->'buyer_name',
        'buyer_phone',v_data->'buyer_phone',
        'delivery_address',v_data->'delivery_address'
      )
    );

    IF v_driver IS NOT NULL THEN
      PERFORM private.zune_delivery_notify_driver(
        v_driver,'driver_delivery_assigned',
        'Umepangiwa delivery mpya','A new delivery is assigned to you',
        'Umepewa kazi ya kupeleka oda ' || coalesce(v_data->>'order_id','') ||
          '. Fungua Driver Dashboard kuona taarifa za mnunuzi, duka na pickup.',
        'You have been assigned order ' || coalesce(v_data->>'order_id','') ||
          '. Open Driver Dashboard for customer, store and pickup details.',
        './jobs.html',
        coalesce(v_data,jsonb_build_object('delivery_id',NEW.id,'status',NEW.status))
      );
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.assigned_driver_id IS NOT NULL
       AND OLD.assigned_driver_id IS DISTINCT FROM NEW.assigned_driver_id THEN
      PERFORM private.zune_delivery_notify_driver(
        OLD.assigned_driver_id,'driver_delivery_changed',
        'Assignment ya delivery imebadilika','Your delivery assignment changed',
        'Oda hii imeondolewa kwenye kazi zako kwa sababu dereva amebadilishwa.',
        'This delivery has been removed from your assigned jobs because the driver was changed.',
        './jobs.html',
        jsonb_build_object('event_key','driver_delivery_changed','delivery_id',NEW.id,
          'order_id',coalesce(v_data->>'order_id',''))
      );
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status
     AND v_driver IS NOT NULL AND auth.uid() IS DISTINCT FROM v_driver THEN
    v_status := coalesce(NEW.status,'');
    v_title_sw := CASE v_status
      WHEN 'ready_for_pickup' THEN 'Mzigo uko tayari kuchukuliwa'
      WHEN 'picked_up' THEN 'Hali ya mzigo imesasishwa'
      WHEN 'in_transit' THEN 'Safari ya delivery imesasishwa'
      WHEN 'delivered' THEN 'Mzigo umefikishwa'
      WHEN 'completed' THEN 'Delivery imekamilika'
      WHEN 'cancelled' THEN 'Delivery imeghairiwa'
      ELSE 'Hali ya oda imebadilika' END;
    v_title_en := CASE v_status
      WHEN 'ready_for_pickup' THEN 'Order ready for pickup'
      WHEN 'picked_up' THEN 'Pickup status updated'
      WHEN 'in_transit' THEN 'Delivery trip updated'
      WHEN 'delivered' THEN 'Order marked as delivered'
      WHEN 'completed' THEN 'Delivery completed'
      WHEN 'cancelled' THEN 'Delivery cancelled'
      ELSE 'Delivery status changed' END;
    v_body_sw := 'Fungua Oda zangu kuona hatua mpya ya delivery yako.';
    v_body_en := 'Open My Deliveries to see the latest delivery progress.';
    PERFORM private.zune_delivery_notify_driver(
      v_driver,'delivery_status',v_title_sw,v_title_en,v_body_sw,v_body_en,
      './jobs.html',jsonb_build_object('delivery_id',NEW.id,'status',NEW.status)
    );
  END IF;

  RETURN NEW;
END;
$function$;


-- Promote event data into the email renderer and pass a clean detail block so
-- the existing worker can render role-specific order/delivery information.
CREATE OR REPLACE FUNCTION private.zune_enqueue_email_from_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_type_id uuid;
  v_enabled boolean;
  v_channels text[];
  v_email_enabled boolean;
  v_locale text;
  v_payload jsonb;
BEGIN
  SELECT nt.id, nt.enabled, nt.allowed_channels
    INTO v_type_id, v_enabled, v_channels
    FROM public.notification_types nt
   WHERE nt.type_key = NEW.type
   LIMIT 1;

  IF NOT FOUND OR NOT coalesce(v_enabled,false)
     OR NOT ('email' = ANY(coalesce(v_channels,array[]::text[]))) THEN
    RETURN NEW;
  END IF;

  SELECT coalesce(cs.enabled,false)
    INTO v_email_enabled
    FROM public.notification_channel_settings cs
   WHERE cs.channel='email'
   LIMIT 1;

  IF NOT coalesce(v_email_enabled,false) THEN
    RETURN NEW;
  END IF;

  SELECT coalesce(lower(nul.locale),'en')
    INTO v_locale
    FROM public.notification_user_locales nul
   WHERE nul.user_id=NEW.user_id
   LIMIT 1;
  v_locale := coalesce(v_locale,'en');

  v_payload := jsonb_build_object(
    'event_key',coalesce(NEW.data->>'event_key',NEW.data->>'template_key',NEW.data->>'event_type',NEW.type),
    'title_sw',NEW.title_sw,
    'title_en',NEW.title_en,
    'body_sw',NEW.body_sw,
    'body_en',NEW.body_en,
    'action_url',NEW.action_url,
    'notification_id',NEW.id,
    'notification_type',NEW.type,
    'data',coalesce(NEW.data,'{}'::jsonb),
    'details',coalesce(NEW.data->'details',NEW.data-'event_key'-'order_uuid')
  ) || (coalesce(NEW.data,'{}'::jsonb)-'details');

  INSERT INTO public.notification_outbox
    (type_id,user_id,channel,locale,payload,status,dedupe_key)
  VALUES
    (v_type_id,NEW.user_id,'email',v_locale,v_payload,'queued',
     'event-email:' || NEW.id::text)
  ON CONFLICT (dedupe_key) DO NOTHING;

  RETURN NEW;
END;
$function$;


-- Route order-created admin alerts through the dedicated Admin Order Alert template.
CREATE OR REPLACE FUNCTION private.zune_fanout_admin_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_admin record;
  v_type text;
  v_data jsonb;
  v_order record;
BEGIN
  v_type := CASE WHEN NEW.entity_table='orders' THEN 'admin_order_alert' ELSE 'admin_event' END;
  v_data := jsonb_build_object(
    'event_key',v_type,
    'admin_notification_id',NEW.id,
    'event_type',NEW.event_type,
    'entity_table',NEW.entity_table,
    'entity_id',NEW.entity_id,
    'priority',NEW.priority,
    'source_table',NEW.source_table,
    'source_id',NEW.source_id
  );

  IF NEW.entity_table='orders' AND NEW.entity_id IS NOT NULL THEN
    SELECT o.id,
           coalesce(nullif(o.public_order_id,''),nullif(o.order_number::text,''),o.id::text) AS public_order_id,
           o.total_price,o.payment_method,o.status
      INTO v_order
      FROM public.orders o
     WHERE o.id=NEW.entity_id::uuid;

    IF FOUND THEN
      v_data := v_data || jsonb_build_object(
        'order_id',v_order.public_order_id,
        'order_uuid',v_order.id,
        'amount',v_order.total_price,
        'payment_method',v_order.payment_method,
        'status',v_order.status,
        'details',jsonb_build_object(
          'order_id',v_order.public_order_id,
          'amount',v_order.total_price,
          'payment_method',v_order.payment_method,
          'status',v_order.status
        )
      );
    END IF;
  END IF;

  FOR v_admin IN
    SELECT p.id
      FROM public.profiles p
     WHERE p.role::text='admin'
       AND p.removed_at IS NULL
       AND coalesce(p.account_status,'active')='active'
  LOOP
    INSERT INTO public.notifications
      (user_id,type,title_sw,title_en,body_sw,body_en,action_url,data)
    VALUES
      (v_admin.id,v_type,
       coalesce(NEW.title,'Taarifa ya ZUNE'),
       coalesce(NEW.title,'ZUNE alert'),
       coalesce(NEW.message,'Kuna tukio jipya linalohitaji kuangaliwa.'),
       coalesce(NEW.message,'A new event requires your attention.'),
       CASE WHEN NEW.target_page IS NOT NULL AND NEW.target_page<>''
         THEN '/admin/pages/' || regexp_replace(NEW.target_page,'[^a-zA-Z0-9_-]','','g') || '.html'
         ELSE '/admin/pages/notifications.html' END,
       v_data);
  END LOOP;

  RETURN NEW;
END;
$function$;

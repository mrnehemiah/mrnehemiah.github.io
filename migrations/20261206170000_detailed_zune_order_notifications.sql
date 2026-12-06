-- Detailed, role-aware in-app order notifications for ZUNE Marketplace.
-- Reuses the existing notification pipeline and schema; no table, policy, or user data changes.
-- Includes order ID, product, quantity, total, payment method, and next-step guidance.
begin;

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
         'Tumepokea oda ' || v_order_public_id || ' ya bidhaa ' || coalesce(v_product_name,'bidhaa uliyochagua') || ' (idadi: ' || coalesce(NEW.quantity,1)::text || ') kutoka ' || coalesce(v_store_name,'duka la ZUNE') || '. Jumla ya oda: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Njia ya malipo: ' || coalesce(v_payment_method,'itaonyeshwa kwenye maelezo ya oda') || '. Tutakujulisha kila hatua hadi oda ifikishwe.',
         'We received order ' || v_order_public_id || ' for ' || coalesce(v_product_name,'your selected product') || ' (quantity: ' || coalesce(NEW.quantity,1)::text || ') from ' || coalesce(v_store_name,'a ZUNE store') || '. Order total: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Payment method: ' || coalesce(v_payment_method,'see order details') || '. We will keep you updated until delivery.',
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
         'Duka ' || coalesce(v_store_name,'lako') || ' limepokea oda mpya ' || v_order_public_id || '. Mnunuzi: ' || coalesce(v_buyer_name,'mnunuzi wa ZUNE') || '. Bidhaa: ' || coalesce(v_product_name,'bidhaa') || '; idadi: ' || coalesce(NEW.quantity,1)::text || '; jumla: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '; njia ya malipo: ' || coalesce(v_payment_method,'haijaainishwa') || '. Fungua oda kuona taarifa za mnunuzi na anwani ya delivery kabla ya kuanza maandalizi.',
         'Store ' || coalesce(v_store_name,'yours') || ' received new order ' || v_order_public_id || '. Customer: ' || coalesce(v_buyer_name,'ZUNE customer') || '. Product: ' || coalesce(v_product_name,'product') || '; quantity: ' || coalesce(NEW.quantity,1)::text || '; total: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '; payment method: ' || coalesce(v_payment_method,'not specified') || '. Open the order to review customer and delivery details before preparing it.',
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
        v_body_sw := 'Oda ' || v_order_public_id || ' ya bidhaa ' || coalesce(v_product_name,'bidhaa') || ' kutoka ' || coalesce(v_store_name,'duka la ZUNE') || ' imethibitishwa. Jumla: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Muuzaji anaendelea na maandalizi.'; v_body_en := 'Order ' || v_order_public_id || ' for ' || coalesce(v_product_name,'your product') || ' from ' || coalesce(v_store_name,'the ZUNE store') || ' is confirmed. Total: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. The seller is proceeding with preparation.';
      WHEN 'completed' THEN
        v_title_sw := 'Oda imekamilika'; v_title_en := 'Order completed';
        v_body_sw := 'Oda ' || v_order_public_id || ' ya bidhaa ' || coalesce(v_product_name,'bidhaa') || ' imekamilika. Jumla ya oda ilikuwa TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Asante kwa kutumia ZUNE.'; v_body_en := 'Order ' || v_order_public_id || ' for ' || coalesce(v_product_name,'your product') || ' is complete. The order total was TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Thank you for using ZUNE.';
      WHEN 'cancelled' THEN
        v_title_sw := 'Oda imeghairiwa'; v_title_en := 'Order cancelled';
        v_body_sw := 'Oda ' || v_order_public_id || ' ya bidhaa ' || coalesce(v_product_name,'bidhaa') || ' imeghairiwa. Jumla ya oda: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Fungua maelezo ya oda kuona hatua zinazofuata kuhusu malipo au marejesho.'; v_body_en := 'Order ' || v_order_public_id || ' for ' || coalesce(v_product_name,'your product') || ' has been cancelled. Order total: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Open the order details to see next steps for payment or refunds.';
      ELSE
        v_title_sw := 'Hali ya oda imebadilika'; v_title_en := 'Order status updated';
        v_body_sw := 'Hali ya oda ' || v_order_public_id || ' ya bidhaa ' || coalesce(v_product_name,'bidhaa') || ' kutoka ' || coalesce(v_store_name,'duka la ZUNE') || ' imebadilika kuwa: ' || NEW.status::text || '. Jumla ya oda: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Fungua ufuatiliaji kuona hatua inayofuata.';
        v_body_en := 'Order ' || v_order_public_id || ' for ' || coalesce(v_product_name,'your product') || ' from ' || coalesce(v_store_name,'the ZUNE store') || ' changed to: ' || NEW.status::text || '. Order total: TSh ' || to_char(v_amount,'FM999G999G999G990D00') || '. Open tracking to see the next step.';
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
      v_body_sw := 'Malipo ya TSh ' || to_char(v_amount,'FM999G999G999G990D00') || ' kwa oda ' || v_order_public_id || ' yamethibitishwa. Bidhaa: ' || coalesce(v_product_name,'bidhaa') || '. Hifadhi taarifa hii kama kumbukumbu ya malipo.'; v_body_en := 'Payment of TSh ' || to_char(v_amount,'FM999G999G999G990D00') || ' for order ' || v_order_public_id || ' is confirmed. Product: ' || coalesce(v_product_name,'product') || '. Keep this notification as your payment record.';
    ELSIF lower(NEW.payment_status) IN ('failed','cancelled','declined') THEN
      v_title_sw := 'Malipo hayajakamilika'; v_title_en := 'Payment was not completed';
      v_body_sw := 'Malipo ya TSh ' || to_char(v_amount,'FM999G999G999G990D00') || ' kwa oda ' || v_order_public_id || ' hayajakamilika. Bidhaa: ' || coalesce(v_product_name,'bidhaa') || '. Kagua njia ya malipo au jaribu tena; usifanye malipo mara mbili ikiwa muamala bado unasubiri uthibitisho.';
      v_body_en := 'Payment of TSh ' || to_char(v_amount,'FM999G999G999G990D00') || ' for order ' || v_order_public_id || ' was not completed. Product: ' || coalesce(v_product_name,'product') || '. Check the payment method or retry; do not pay twice if the transaction is still pending.';
    ELSE
      v_title_sw := 'Hali ya malipo imebadilika'; v_title_en := 'Payment status updated';
      v_body_sw := 'Hali ya malipo ya oda ' || v_order_public_id || ' yenye jumla ya TSh ' || to_char(v_amount,'FM999G999G999G990D00') || ' imebadilika kuwa: ' || NEW.payment_status || '. Kagua historia ya muamala kwa taarifa zaidi.';
      v_body_en := 'Payment status for order ' || v_order_public_id || ' with a total of TSh ' || to_char(v_amount,'FM999G999G999G990D00') || ' changed to: ' || NEW.payment_status || '. Check transaction history for more information.';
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

commit;

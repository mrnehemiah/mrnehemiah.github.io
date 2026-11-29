-- ZUNE Smart Product Card customization + customer actions.
-- Additive only. Apply after review; this file is not executed automatically.
CREATE TABLE IF NOT EXISTS public.zune_product_card_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  config jsonb NOT NULL DEFAULT '{"enabled":true,"showWishlist":true,"showQuickView":true,"showAddToCart":true,"showBuyNow":true,"showShare":true,"showCopyLink":true,"showReport":true,"showFollowStore":true,"showStock":true,"showPriceAlert":true,"showCompare":true,"lowStockThreshold":5,"animations":true,"mobileCompact":true,"desktopPremium":true}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);
INSERT INTO public.zune_product_card_config(id) VALUES(true) ON CONFLICT(id) DO NOTHING;
ALTER TABLE public.zune_product_card_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zune_product_card_config_public_read ON public.zune_product_card_config;
CREATE POLICY zune_product_card_config_public_read ON public.zune_product_card_config FOR SELECT TO anon,authenticated USING(true);
DROP POLICY IF EXISTS zune_product_card_config_admin_write ON public.zune_product_card_config;
CREATE POLICY zune_product_card_config_admin_write ON public.zune_product_card_config FOR ALL TO authenticated USING(public.zune_is_admin()) WITH CHECK(public.zune_is_admin());
GRANT SELECT ON public.zune_product_card_config TO anon,authenticated;
GRANT INSERT,UPDATE,DELETE ON public.zune_product_card_config TO authenticated;

CREATE TABLE IF NOT EXISTS public.zune_store_follows (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 store_owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,store_owner_id),
 CHECK(user_id<>store_owner_id)
);
ALTER TABLE public.zune_store_follows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zune_store_follows_own_select ON public.zune_store_follows;
CREATE POLICY zune_store_follows_own_select ON public.zune_store_follows FOR SELECT TO authenticated USING(user_id=auth.uid());
DROP POLICY IF EXISTS zune_store_follows_own_insert ON public.zune_store_follows;
CREATE POLICY zune_store_follows_own_insert ON public.zune_store_follows FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid());
DROP POLICY IF EXISTS zune_store_follows_own_delete ON public.zune_store_follows;
CREATE POLICY zune_store_follows_own_delete ON public.zune_store_follows FOR DELETE TO authenticated USING(user_id=auth.uid());
GRANT SELECT,INSERT,DELETE ON public.zune_store_follows TO authenticated;

CREATE TABLE IF NOT EXISTS public.zune_product_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 4 AND 500),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','reviewing','resolved','dismissed')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(product_id,reporter_id)
);
ALTER TABLE public.zune_product_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zune_product_reports_own_insert ON public.zune_product_reports;
CREATE POLICY zune_product_reports_own_insert ON public.zune_product_reports FOR INSERT TO authenticated WITH CHECK(reporter_id=auth.uid());
DROP POLICY IF EXISTS zune_product_reports_own_read ON public.zune_product_reports;
CREATE POLICY zune_product_reports_own_read ON public.zune_product_reports FOR SELECT TO authenticated USING(reporter_id=auth.uid() OR public.zune_is_admin());
DROP POLICY IF EXISTS zune_product_reports_admin_update ON public.zune_product_reports;
CREATE POLICY zune_product_reports_admin_update ON public.zune_product_reports FOR UPDATE TO authenticated USING(public.zune_is_admin()) WITH CHECK(public.zune_is_admin());
GRANT SELECT,INSERT,UPDATE ON public.zune_product_reports TO authenticated;

CREATE TABLE IF NOT EXISTS public.zune_back_in_stock_alerts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,product_id)
);
ALTER TABLE public.zune_back_in_stock_alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zune_back_in_stock_own_all ON public.zune_back_in_stock_alerts;
CREATE POLICY zune_back_in_stock_own_all ON public.zune_back_in_stock_alerts FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.zune_back_in_stock_alerts TO authenticated;

CREATE TABLE IF NOT EXISTS public.zune_product_card_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 event_type text NOT NULL CHECK(event_type IN ('quick_view','add_to_cart_intent','buy_now_intent','share','copy_link','showCompare','showPriceAlert','showFollowStore','showReport','showBackInStock')),
 metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zune_product_card_events_product_created_idx ON public.zune_product_card_events(product_id,created_at DESC);
ALTER TABLE public.zune_product_card_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zune_product_card_events_insert ON public.zune_product_card_events;
CREATE POLICY zune_product_card_events_insert ON public.zune_product_card_events FOR INSERT TO anon,authenticated WITH CHECK(user_id IS NULL OR user_id=auth.uid());
DROP POLICY IF EXISTS zune_product_card_events_admin_read ON public.zune_product_card_events;
CREATE POLICY zune_product_card_events_admin_read ON public.zune_product_card_events FOR SELECT TO authenticated USING(public.zune_is_admin());
GRANT INSERT ON public.zune_product_card_events TO anon,authenticated;
GRANT SELECT ON public.zune_product_card_events TO authenticated;

CREATE OR REPLACE FUNCTION public.zune_notify_back_in_stock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE a record;
BEGIN
 IF NEW.stock_quantity IS NOT NULL AND NEW.stock_quantity > 0 AND (OLD.stock_quantity IS NULL OR OLD.stock_quantity <= 0) THEN
  FOR a IN SELECT id,user_id FROM public.zune_back_in_stock_alerts WHERE product_id=NEW.id AND active=true LOOP
   INSERT INTO public.notifications(user_id,type,title_sw,title_en,body_sw,body_en,action_url,data)
   VALUES(a.user_id,'back_in_stock','Bidhaa imepatikana tena','Product back in stock',
    'Bidhaa '||NEW.title||' inapatikana tena.',''||NEW.title||' is available again.',
    '/?tab=home',jsonb_build_object('product_id',NEW.id,'alert_id',a.id));
   UPDATE public.zune_back_in_stock_alerts SET active=false WHERE id=a.id;
  END LOOP;
 END IF;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS zune_products_back_in_stock ON public.products;
CREATE TRIGGER zune_products_back_in_stock AFTER UPDATE OF stock_quantity ON public.products
FOR EACH ROW EXECUTE FUNCTION public.zune_notify_back_in_stock();

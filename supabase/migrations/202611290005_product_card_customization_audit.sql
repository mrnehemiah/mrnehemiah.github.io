-- Product Card settings audit trail. Apply only after reviewing the parent migration.
ALTER TABLE public.zune_product_card_config
  ADD COLUMN IF NOT EXISTS change_reason text;
CREATE TABLE IF NOT EXISTS public.zune_product_card_config_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reason text,
  changed_keys text[] NOT NULL DEFAULT '{}',
  old_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  new_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.zune_product_card_config_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS zune_product_card_config_audit_admin_read ON public.zune_product_card_config_audit;
CREATE POLICY zune_product_card_config_audit_admin_read ON public.zune_product_card_config_audit
  FOR SELECT TO authenticated USING(public.zune_is_admin() AND public.zune_current_session_valid());
GRANT SELECT ON public.zune_product_card_config_audit TO authenticated;

CREATE OR REPLACE FUNCTION public.zune_audit_product_card_config()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE changed text[];
BEGIN
  SELECT coalesce(array_agg(k ORDER BY k),'{}'::text[]) INTO changed
  FROM (
    SELECT new_key AS k FROM jsonb_object_keys(coalesce(NEW.config,'{}'::jsonb)) AS new_keys(new_key)
    UNION
    SELECT old_key AS k FROM jsonb_object_keys(coalesce(OLD.config,'{}'::jsonb)) AS old_keys(old_key)
  ) keys
  WHERE coalesce(NEW.config->k,'null'::jsonb) IS DISTINCT FROM coalesce(OLD.config->k,'null'::jsonb);
  INSERT INTO public.zune_product_card_config_audit(changed_by,reason,changed_keys,old_config,new_config)
  VALUES(auth.uid(),NEW.change_reason,changed,coalesce(OLD.config,'{}'::jsonb),coalesce(NEW.config,'{}'::jsonb));
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS zune_product_card_config_audit_trigger ON public.zune_product_card_config;
CREATE TRIGGER zune_product_card_config_audit_trigger
  AFTER UPDATE OF config ON public.zune_product_card_config
  FOR EACH ROW EXECUTE FUNCTION public.zune_audit_product_card_config();\nREVOKE EXECUTE ON FUNCTION public.zune_audit_product_card_config() FROM PUBLIC, anon, authenticated;

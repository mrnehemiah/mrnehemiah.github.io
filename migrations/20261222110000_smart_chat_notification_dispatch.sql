-- Additive server-side dispatch of existing ZUNE notification rows to Smart Chat.
-- Requires a matching ZUNE_EVENT_INGEST_SECRET Edge Function secret in Smart Chat.
-- This migration is source-only until explicitly reviewed and applied.
do $block$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'smart_chat_event_ingest_secret') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'smart_chat_event_ingest_secret',
      'HMAC credential for server-to-server Smart Chat central notification delivery'
    );
  end if;
end;
$block$;

create or replace function public.zune_dispatch_smart_chat_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_secret text;
  v_timestamp text;
  v_source text;
  v_category text;
  v_priority text;
  v_action_path text;
  v_event jsonb;
  v_body text;
  v_signature text;
begin
  select d.decrypted_secret into v_secret
  from vault.decrypted_secrets d
  where d.name = 'smart_chat_event_ingest_secret'
  limit 1;

  if v_secret is null then
    raise warning 'Smart Chat event secret unavailable; notification remains in ZUNE inbox only';
    return new;
  end if;

  v_source := case
    when lower(coalesce(new.type,'')) like 'admin%' or lower(coalesce(new.type,'')) = 'broadcast'
      or lower(coalesce(new.type,'')) like 'product_question_%'
      or lower(coalesce(new.type,'')) like 'product_moderation%' then 'admin'
    when lower(coalesce(new.type,'')) like 'seller%' or lower(coalesce(new.type,'')) like 'store%' then 'seller'
    when lower(coalesce(new.type,'')) like 'driver_delivery%' or lower(coalesce(new.type,'')) like 'delivery%' then 'delivery'
    when lower(coalesce(new.type,'')) like 'account%' or lower(coalesce(new.type,'')) like 'security%' then 'account'
    when lower(coalesce(new.type,'')) like 'music%' then 'music'
    else 'marketplace'
  end;

  v_category := case
    when lower(coalesce(new.type,'')) like 'security%' then 'security'
    when lower(coalesce(new.type,'')) like 'payment%' or lower(coalesce(new.type,'')) like 'wallet%' or lower(coalesce(new.type,'')) like 'refund%' then 'payments'
    when lower(coalesce(new.type,'')) like 'order%' or lower(coalesce(new.type,'')) like 'new_order%' then 'orders'
    when lower(coalesce(new.type,'')) like 'driver_delivery%' or lower(coalesce(new.type,'')) like 'delivery%' then 'delivery'
    when lower(coalesce(new.type,'')) like 'seller%' or lower(coalesce(new.type,'')) like 'store%' then 'seller'
    when lower(coalesce(new.type,'')) like 'music%' then 'music'
    when lower(coalesce(new.type,'')) like 'promotion%' or lower(coalesce(new.type,'')) like 'coupon%' or lower(coalesce(new.type,'')) like 'offer%' then 'promotions'
    when lower(coalesce(new.type,'')) like 'support%' or lower(coalesce(new.type,'')) like 'message%' then 'support'
    when lower(coalesce(new.type,'')) like 'admin%' or lower(coalesce(new.type,'')) = 'broadcast'
      or lower(coalesce(new.type,'')) like 'product_question_%'
      or lower(coalesce(new.type,'')) like 'product_moderation%' then 'admin'
    when lower(coalesce(new.type,'')) like 'account%' then 'account'
    else 'system'
  end;

  v_priority := case
    when lower(coalesce(new.type,'')) like 'security%' then 'security'
    when lower(coalesce(new.data->>'priority','')) in ('important','security') then lower(new.data->>'priority')
    else 'normal'
  end;
  v_action_path := case
    when coalesce(new.action_url,'') like '/%' and coalesce(new.action_url,'') not like '//%' then left(new.action_url,500)
    when coalesce(new.action_url,'') like 'https://mrnehemiah.github.io/%'
      then left(split_part(new.action_url, 'https://mrnehemiah.github.io', 2), 500)
    else '/smart-chat/home.html'
  end;

  v_event := jsonb_build_object(
    'source_app', v_source,
    'source_event_id', new.id::text,
    'recipient_zune_user_id', new.user_id::text,
    'event_type', lower(coalesce(new.type,'system_update')),
    'category', v_category,
    'priority', v_priority,
    'title_sw', coalesce(nullif(new.title_sw,''), nullif(new.title_en,''), 'Taarifa mpya ya ZUNE'),
    'body_sw', coalesce(new.body_sw,''),
    'title_en', coalesce(nullif(new.title_en,''), nullif(new.title_sw,''), 'New ZUNE update'),
    'body_en', coalesce(new.body_en,''),
    'action_path', v_action_path,
    'occurred_at', coalesce(new.created_at, now())
  );

  v_body := v_event::text;
  v_timestamp := floor(extract(epoch from clock_timestamp()))::bigint::text;
  v_signature := encode(
    extensions.hmac(convert_to(v_timestamp || '.' || v_body, 'UTF8'), convert_to(v_secret, 'UTF8'), 'sha256'),
    'hex'
  );

  perform net.http_post(
    url := 'https://sbgppsuvajxvphuuzgbh.supabase.co/functions/v1/zune-event-ingest',
    body := v_body::jsonb,
    params := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-zune-event-timestamp', v_timestamp,
      'x-zune-event-signature', 'sha256=' || v_signature
    ),
    timeout_milliseconds := 5000
  );

  return new;
exception when others then
  -- The original ZUNE notification must still commit if the additional
  -- Smart Chat delivery service is temporarily unavailable.
  raise warning 'Smart Chat notification dispatch failed: %', sqlerrm;
  return new;
end;
$function$;

revoke all on function public.zune_dispatch_smart_chat_notification() from public, anon, authenticated, service_role;
drop trigger if exists "zune-smart-chat-notifications" on public.notifications;
create trigger "zune-smart-chat-notifications"
after insert on public.notifications
for each row execute function public.zune_dispatch_smart_chat_notification();

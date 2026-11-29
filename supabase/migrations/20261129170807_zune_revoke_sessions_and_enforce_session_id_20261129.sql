create or replace function public.zune_current_session_valid()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then true
    when ((select auth.jwt())->>'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then exists (
        select 1 from auth.sessions s
        where s.id = ((select auth.jwt())->>'session_id')::uuid
          and s.user_id = (select auth.uid())
          and (s.not_after is null or s.not_after > now())
      )
    else false
  end
$$;
grant execute on function public.zune_current_session_valid() to public;

create or replace function public.zune_danger_zone_revoke_sessions(p_user_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_deleted integer := 0;
begin
  if p_user_id is null then raise exception 'USER_ID_REQUIRED'; end if;
  delete from auth.sessions where user_id = p_user_id;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;
revoke all on function public.zune_danger_zone_revoke_sessions(uuid) from public, anon, authenticated;
grant execute on function public.zune_danger_zone_revoke_sessions(uuid) to service_role;

do $$
declare pol record; using_expr text; check_expr text; stmt text;
begin
  for pol in
    select schemaname, tablename, policyname, cmd, qual, with_check
    from pg_policies
    where schemaname in ('public', 'storage')
      and roles && array['authenticated'::name, 'public'::name]
  loop
    using_expr := null;
    check_expr := null;
    if pol.cmd in ('SELECT', 'UPDATE', 'DELETE', 'ALL') then
      using_expr := '(' || coalesce(pol.qual, 'true') || ') AND public.zune_current_session_valid()';
    end if;
    if pol.cmd in ('INSERT', 'UPDATE', 'ALL') then
      check_expr := '(' || coalesce(pol.with_check, 'true') || ') AND public.zune_current_session_valid()';
    end if;
    stmt := format('ALTER POLICY %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    if using_expr is not null then stmt := stmt || format(' USING (%s)', using_expr); end if;
    if check_expr is not null then stmt := stmt || format(' WITH CHECK (%s)', check_expr); end if;
    execute stmt;
  end loop;
end;
$$;

do $$
declare fn record; updated_definition text;
begin
  for fn in
    select pg_get_functiondef(p.oid) as definition
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_language l on l.oid = p.prolang
    where n.nspname in ('public', 'private')
      and p.prosecdef
      and l.lanname = 'plpgsql'
      and pg_get_functiondef(p.oid) ilike '%auth.uid%'
  loop
    updated_definition := regexp_replace(
      fn.definition,
      '(\$function\$.*?begin)',
      E'\\1\n  IF auth.uid() IS NOT NULL AND NOT public.zune_current_session_valid() THEN RAISE EXCEPTION ''SESSION_REVOKED'' USING ERRCODE = ''28000''; END IF;',
      'i'
    );
    if updated_definition = fn.definition then raise exception 'Could not inject session guard into a security-definer function.'; end if;
    execute updated_definition;
  end loop;
end;
$$;

create or replace function public.zune_is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.zune_current_session_valid() and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role::text = 'admin'
      and coalesce(p.account_status::text, 'active') = 'active' and p.removed_at is null
  )
$$;

create or replace function public.zune_seller_owner_id()
returns uuid language sql stable security definer set search_path = 'public', 'private'
as $$
  select case
    when not public.zune_current_session_valid() then null::uuid
    when not private.zune_system_module_enabled('seller_dashboard') and not public.zune_is_admin() then null::uuid
    else coalesce((
      select i.owner_id from private.seller_portal_identities i
      join public.stores s on s.id=i.store_id and s.owner_id=i.owner_id and s.is_active=true
      join public.profiles p on p.id=i.owner_id
      where i.auth_user_id=auth.uid() and p.role='vendor'
        and coalesce(p.account_status,'active')='active' and p.removed_at is null
      limit 1
    ), case when exists(select 1 from private.seller_portal_identities i where i.auth_user_id=auth.uid())
      then null::uuid else auth.uid() end)
  end
$$;

create or replace function public.wallet_list_payout_accounts()
returns table(id uuid, payout_method text, account_holder_name text, account_last4 text, bank_name text, bank_branch text, verification_status text, is_default boolean, rejection_reason text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select a.id,a.payout_method,a.account_holder_name,a.account_last4,a.bank_name,a.bank_branch,a.verification_status,a.is_default,a.rejection_reason,a.created_at
  from public.wallet_payout_accounts a
  where (zune_access.system_module_enabled('accounts') or zune_access.is_current_admin())
    and a.user_id=auth.uid() and public.zune_current_session_valid()
  order by a.is_default desc,a.created_at desc
$$;

create or replace function public.wallet_list_refund_requests()
returns table(id uuid, order_id uuid, payment_id uuid, amount numeric, currency text, original_method text, original_method_available boolean, destination text, status text, admin_note text, provider_refund_reference text, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.id,r.order_id,r.payment_id,r.amount,r.currency,r.original_method,r.original_method_available,r.destination,r.status,r.admin_note,r.provider_refund_reference,r.created_at,r.updated_at
  from public.wallet_refund_requests r
  where r.user_id=auth.uid() and public.zune_current_session_valid()
  order by r.created_at desc
$$;

create or replace function public.can_open_zune_dispute(p_order_id uuid, p_buyer_id uuid, p_seller_id uuid)
returns boolean language sql stable security definer set search_path = 'pg_catalog', 'public', 'pg_temp'
as $$
  select public.zune_current_session_valid() and exists (
    select 1 from public.orders o join public.products p on p.id=o.product_id
    where o.id=p_order_id and o.buyer_id=p_buyer_id and p.vendor_id=p_seller_id
      and auth.uid() in (p_buyer_id,p_seller_id)
  )
$$;

create or replace function public.is_chat_member(target_conversation uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.zune_current_session_valid() and exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id=target_conversation and cp.user_id=(select auth.uid())
  )
$$;

create or replace function private.zune_is_trusted_theme_creator()
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.zune_current_session_valid() and exists (
    select 1 from public.zune_theme_trusted_creators tc
    where tc.user_id=(select auth.uid()) and tc.is_active=true
  )
$$;

create or replace function public.zune_seller_chat_customer_names()
returns table(buyer_id uuid, full_name text, zune_id text)
language sql stable security definer set search_path = 'public', 'pg_temp'
as $$
  select distinct c.buyer_id,p.full_name,p.zune_id
  from public.chat_conversations c join public.profiles p on p.id=c.buyer_id
  where (private.zune_system_module_enabled('seller_dashboard') or public.zune_is_admin())
    and public.zune_current_session_valid() and auth.uid() is not null
    and public.zune_seller_owner_id() is not null
    and c.seller_id=public.zune_seller_owner_id()
    and p.account_status='active' and p.removed_at is null
$$;

create or replace function public.zune_seller_portal_current_store()
returns table(store_name text, category text, logo_url text, store_status text, region text, district text)
language sql stable security definer set search_path = 'public', 'private'
as $$
  select s.store_name,s.category,s.logo_url,s.store_status,s.region,s.district
  from private.seller_portal_identities i
  join public.stores s on s.id=i.store_id and s.owner_id=i.owner_id
  join public.profiles p on p.id=i.owner_id
  where (private.zune_system_module_enabled('seller_dashboard') or public.zune_is_admin())
    and public.zune_current_session_valid() and i.auth_user_id=auth.uid()
    and s.is_active=true and p.role='vendor'
    and coalesce(p.account_status,'active')='active' and p.removed_at is null
    and exists(select 1 from public.seller_applications a where a.user_id=i.owner_id and a.status='approved')
  limit 1
$$;

create or replace function public.zune_seller_portal_current_store_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select s.id
  from private.seller_portal_identities i
  join public.stores s on s.id=i.store_id and s.owner_id=i.owner_id
  join public.profiles p on p.id=i.owner_id
  where (private.zune_system_module_enabled('seller_dashboard') or public.zune_is_admin())
    and public.zune_current_session_valid() and i.auth_user_id=(select auth.uid())
    and (select auth.uid()) is not null and s.is_active=true and p.role='vendor'
    and coalesce(p.account_status,'active')='active' and p.removed_at is null
    and exists(select 1 from public.seller_applications a where a.user_id=i.owner_id and a.status='approved')
  limit 1
$$;

create or replace function public.zune_store_follow_stats(p_store_id uuid)
returns table(followers_count bigint, is_following boolean)
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*)::bigint from public.zune_store_follows f where f.store_id=s.id),
    exists(select 1 from public.zune_store_follows f where f.store_id=s.id and f.follower_id=(select auth.uid()))
  from public.stores s
  where s.id=p_store_id and s.is_active=true and public.zune_current_session_valid()
  limit 1
$$;

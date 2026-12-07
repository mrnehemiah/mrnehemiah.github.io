-- Restrict seller order status changes to a narrow, audited RPC.
-- The buyer confirmation workflow remains the only path to completed status.

create table if not exists public.seller_order_status_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  seller_id uuid not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  previous_status text not null,
  new_status text not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists seller_order_status_events_seller_created_idx
  on public.seller_order_status_events (seller_id, created_at desc);
create index if not exists seller_order_status_events_order_created_idx
  on public.seller_order_status_events (order_id, created_at desc);

alter table public.seller_order_status_events enable row level security;
drop policy if exists seller_order_status_events_read_own on public.seller_order_status_events;
create policy seller_order_status_events_read_own
  on public.seller_order_status_events for select to authenticated
  using (public.zune_current_session_valid() and (seller_id = public.zune_seller_owner_id() or public.zune_is_admin()));
revoke all on public.seller_order_status_events from public, anon, authenticated;
grant select on public.seller_order_status_events to authenticated;

drop policy if exists "ZUNE sellers update own orders" on public.orders;
drop policy if exists seller_portal_update_own_orders on public.orders;

create or replace function public.zune_seller_update_order_status(
  p_order_id uuid, p_new_status text, p_reason text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_seller uuid := public.zune_seller_owner_id();
  v_order public.orders%rowtype;
  v_product_vendor uuid;
  v_status text := lower(btrim(coalesce(p_new_status, '')));
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null then raise exception 'Authenticated seller session required' using errcode = '28000'; end if;
  if not public.zune_current_session_valid() then raise exception 'Seller session is no longer valid' using errcode = '28000'; end if;
  if v_seller is null then raise exception 'Seller account required' using errcode = '42501'; end if;
  if p_order_id is null then raise exception 'Order ID is required' using errcode = '22023'; end if;
  if v_status not in ('confirmed', 'cancelled') then raise exception 'Seller may only confirm or cancel an order.' using errcode = '22023'; end if;
  select o.* into v_order from public.orders o where o.id = p_order_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  select p.vendor_id into v_product_vendor from public.products p where p.id = v_order.product_id;
  if coalesce(v_order.vendor_id, v_product_vendor) is distinct from v_seller then
    raise exception 'You cannot update another seller order.' using errcode = '42501';
  end if;
  if v_order.status::text = v_status then raise exception 'Order already has this status.' using errcode = '22023'; end if;
  if not ((v_order.status::text = 'pending' and v_status in ('confirmed', 'cancelled')) or (v_order.status::text = 'confirmed' and v_status = 'cancelled')) then
    raise exception 'Invalid order status transition: % to %', v_order.status::text, v_status using errcode = '22023';
  end if;
  if v_status = 'cancelled' and lower(coalesce(v_order.payment_status, '')) in ('paid', 'completed', 'succeeded', 'settled') then
    raise exception 'Oda imelipiwa. Tafadhali fuata utaratibu wa refund kabla ya kuifuta.' using errcode = '22023';
  end if;
  update public.orders set status = v_status::public.order_status where id = p_order_id;
  insert into public.seller_order_status_events(order_id,seller_id,actor_id,previous_status,new_status,reason)
  values(p_order_id,v_seller,v_actor,v_order.status::text,v_status,coalesce(v_reason,'Seller status update'));
  return jsonb_build_object('success',true,'order_id',p_order_id,'previous_status',v_order.status::text,'status',v_status);
end;
$function$;
revoke all on function public.zune_seller_update_order_status(uuid,text,text) from public, anon;
grant execute on function public.zune_seller_update_order_status(uuid,text,text) to authenticated;
